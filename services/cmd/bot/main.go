// bot — Telegram-бот «1 из 8 миллиардов».
// Сначала выбор языка, дальше всё меню живёт в одном сообщении с баннером,
// которое редактируется по нажатию кнопок. Апдейты обрабатываются параллельно.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"log/slog"
	"mime/multipart"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"oneineight/internal/config"
)

type Bot struct {
	token       string
	usersURL    string
	internalKey string
	urlFile     string
	adminID     int64
	channel     string
	api         *http.Client // запросы к Bot API
	poll        *http.Client // long polling
	internal    *http.Client // запросы к нашим сервисам
	log         *slog.Logger

	mu        sync.Mutex
	publicURL string
	photoID   string
	banner    []byte

	chatLocks sync.Map // int64 → *sync.Mutex: порядок действий внутри одного чата
	sem       chan struct{}
}

type apiResp struct {
	OK          bool            `json:"ok"`
	Result      json.RawMessage `json:"result"`
	Description string          `json:"description"`
}

var errNotModified = errors.New("message is not modified")

func (b *Bot) call(ctx context.Context, method string, params any) (json.RawMessage, error) {
	body, _ := json.Marshal(params)
	req, _ := http.NewRequestWithContext(ctx, "POST", "https://api.telegram.org/bot"+b.token+"/"+method, bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	client := b.api
	if method == "getUpdates" {
		client = b.poll
	}
	res, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	var r apiResp
	if err := json.NewDecoder(res.Body).Decode(&r); err != nil {
		return nil, err
	}
	if !r.OK {
		if strings.Contains(r.Description, "message is not modified") {
			return nil, errNotModified
		}
		return nil, fmt.Errorf("%s: %s", method, r.Description)
	}
	return r.Result, nil
}

// ——— модели Telegram ———

type User struct {
	ID           int64  `json:"id"`
	FirstName    string `json:"first_name"`
	LanguageCode string `json:"language_code"`
}

type Chat struct {
	ID   int64  `json:"id"`
	Type string `json:"type"`
}

type Message struct {
	MessageID int64  `json:"message_id"`
	From      *User  `json:"from"`
	Chat      Chat   `json:"chat"`
	Text      string `json:"text"`
	Photo     []any  `json:"photo"`
}

type Callback struct {
	ID      string   `json:"id"`
	From    User     `json:"from"`
	Message *Message `json:"message"`
	Data    string   `json:"data"`
}

type ChatMember struct {
	User   User   `json:"user"`
	Status string `json:"status"`
}

type MemberUpdate struct {
	Chat struct {
		ID       int64  `json:"id"`
		Username string `json:"username"`
		Type     string `json:"type"`
	} `json:"chat"`
	Old ChatMember `json:"old_chat_member"`
	New ChatMember `json:"new_chat_member"`
}

type Update struct {
	UpdateID int64         `json:"update_id"`
	Message  *Message      `json:"message"`
	Callback *Callback     `json:"callback_query"`
	Member   *MemberUpdate `json:"chat_member"`
}

// ——— связь с сервисом пользователей ———

func (b *Bot) internalReq(ctx context.Context, method, path string, v any) (*http.Response, error) {
	raw := []byte{}
	if v != nil {
		raw, _ = json.Marshal(v)
	}
	req, _ := http.NewRequestWithContext(ctx, method, b.usersURL+path, bytes.NewReader(raw))
	req.Header.Set("X-Internal-Key", b.internalKey)
	req.Header.Set("Content-Type", "application/json")
	return b.internal.Do(req)
}

// savedLang — язык, который человек уже выбрал (пусто, если ещё не выбирал).
func (b *Bot) savedLang(ctx context.Context, uid int64) string {
	res, err := b.internalReq(ctx, "GET", fmt.Sprintf("/internal/users/tg%d", uid), nil)
	if err != nil {
		return ""
	}
	defer res.Body.Close()
	var u struct {
		Lang string `json:"lang"`
	}
	if res.StatusCode == 200 && json.NewDecoder(res.Body).Decode(&u) == nil {
		if _, ok := T[u.Lang]; ok {
			return u.Lang
		}
	}
	return ""
}

func (b *Bot) langOf(ctx context.Context, u User) string {
	if l := b.savedLang(ctx, u.ID); l != "" {
		return l
	}
	return pickLang(u.LanguageCode)
}

func (b *Bot) fire(ctx context.Context, path string, v any) {
	if res, err := b.internalReq(ctx, "POST", path, v); err == nil {
		res.Body.Close()
	}
}

// ——— публичный адрес Mini App ———

func (b *Bot) appURL(lang string) string {
	b.mu.Lock()
	u := b.publicURL
	b.mu.Unlock()
	if u == "" {
		return ""
	}
	return u + "/?lang=" + url.QueryEscape(lang)
}

func (b *Bot) refreshURL() bool {
	// В облаке адрес постоянный и приходит из окружения, локально — из файла туннеля
	u := config.Get("PUBLIC_URL", "")
	if u == "" {
		raw, err := os.ReadFile(b.urlFile)
		if err != nil {
			return false
		}
		u = string(raw)
	}
	u = strings.TrimRight(strings.TrimSpace(u), "/")
	if !strings.HasPrefix(u, "https://") {
		return false
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	changed := u != b.publicURL
	b.publicURL = u
	return changed
}

// ——— экраны (подпись + клавиатура) ———

type screen struct {
	caption string
	kb      map[string]any
}

func btn(text, data string) map[string]any {
	return map[string]any{"text": text, "callback_data": data}
}

func (b *Bot) playBtn(lang string) map[string]any {
	if u := b.appURL(lang); u != "" {
		return map[string]any{"text": T[lang].Play, "web_app": map[string]string{"url": u}}
	}
	return btn(T[lang].Play, "home")
}

func (b *Bot) homeScreen(lang, name string, admin bool) screen {
	if name == "" {
		name = "👋"
	}
	t := T[lang]
	rows := [][]map[string]any{
		{b.playBtn(lang)},
		{btn(t.Language, "lang"), btn(t.About, "about")},
	}
	_ = admin
	return screen{strings.ReplaceAll(t.Welcome, "{name}", html.EscapeString(name)), map[string]any{"inline_keyboard": rows}}
}

func pickerScreen(current string, withBack bool) screen {
	var rows [][]map[string]any
	var row []map[string]any
	for _, l := range langOrder {
		label := T[l].Flag + " " + T[l].Native
		if l == current {
			label = "✓ " + label
		}
		row = append(row, btn(label, "setlang:"+l))
		if len(row) == 2 {
			rows = append(rows, row)
			row = nil
		}
	}
	if len(row) > 0 {
		rows = append(rows, row)
	}
	if withBack && current != "" {
		rows = append(rows, []map[string]any{btn(backText[current], "home")})
	}
	return screen{pickerCaption, map[string]any{"inline_keyboard": rows}}
}

func (b *Bot) aboutScreen(lang string) screen {
	return screen{T[lang].AboutText, map[string]any{"inline_keyboard": [][]map[string]any{
		{b.playBtn(lang)},
		{btn(backText[lang], "home")},
	}}}
}

// ——— отправка и редактирование ———

// sendScreen отправляет баннер с подписью; file_id баннера кэшируется после первой загрузки.
func (b *Bot) sendScreen(ctx context.Context, chatID int64, s screen) {
	b.mu.Lock()
	photo := b.photoID
	b.mu.Unlock()
	if photo != "" {
		_, err := b.call(ctx, "sendPhoto", map[string]any{"chat_id": chatID, "photo": photo, "caption": s.caption, "parse_mode": "HTML", "reply_markup": s.kb})
		if err == nil {
			return
		}
		b.log.Warn("cached photo failed", "err", err)
	}
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	_ = mw.WriteField("chat_id", strconv.FormatInt(chatID, 10))
	_ = mw.WriteField("caption", s.caption)
	_ = mw.WriteField("parse_mode", "HTML")
	kb, _ := json.Marshal(s.kb)
	_ = mw.WriteField("reply_markup", string(kb))
	fw, _ := mw.CreateFormFile("photo", "1in8b.png")
	_, _ = fw.Write(b.banner)
	mw.Close()
	req, _ := http.NewRequestWithContext(ctx, "POST", "https://api.telegram.org/bot"+b.token+"/sendPhoto", &buf)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	res, err := b.api.Do(req)
	if err != nil {
		b.log.Error("sendPhoto", "err", err)
		return
	}
	defer res.Body.Close()
	var r struct {
		OK     bool `json:"ok"`
		Result struct {
			Photo []struct {
				FileID string `json:"file_id"`
			} `json:"photo"`
		} `json:"result"`
		Description string `json:"description"`
	}
	_ = json.NewDecoder(res.Body).Decode(&r)
	if !r.OK {
		b.log.Error("sendPhoto", "desc", r.Description)
		_, _ = b.call(ctx, "sendMessage", map[string]any{"chat_id": chatID, "text": s.caption, "parse_mode": "HTML", "reply_markup": s.kb})
		return
	}
	if n := len(r.Result.Photo); n > 0 {
		b.mu.Lock()
		b.photoID = r.Result.Photo[n-1].FileID
		b.mu.Unlock()
	}
}

// editScreen меняет подпись и кнопки у существующего сообщения.
func (b *Bot) editScreen(ctx context.Context, m *Message, s screen) {
	var err error
	if len(m.Photo) > 0 {
		_, err = b.call(ctx, "editMessageCaption", map[string]any{"chat_id": m.Chat.ID, "message_id": m.MessageID, "caption": s.caption, "parse_mode": "HTML", "reply_markup": s.kb})
	} else {
		_, err = b.call(ctx, "editMessageText", map[string]any{"chat_id": m.Chat.ID, "message_id": m.MessageID, "text": s.caption, "parse_mode": "HTML", "reply_markup": s.kb})
	}
	if err != nil && !errors.Is(err, errNotModified) {
		b.log.Warn("edit failed, sending new", "err", err)
		b.sendScreen(ctx, m.Chat.ID, s)
	}
}

func (b *Bot) setChatMenu(ctx context.Context, chatID int64, lang string) {
	u := b.appURL(lang)
	if u == "" {
		return
	}
	p := map[string]any{"menu_button": map[string]any{"type": "web_app", "text": T[lang].Menu, "web_app": map[string]string{"url": u}}}
	if chatID != 0 {
		p["chat_id"] = chatID
	}
	if _, err := b.call(ctx, "setChatMenuButton", p); err != nil {
		b.log.Warn("menu button", "err", err)
	}
}

// ——— обработка апдейтов ———

func (b *Bot) handleMessage(ctx context.Context, m *Message) {
	if m.From == nil || m.Chat.Type != "private" {
		return
	}
	u := *m.From
	admin := u.ID == b.adminID
	go b.fire(context.Background(), fmt.Sprintf("/internal/users/tg%d/seen", u.ID), map[string]any{"name": u.FirstName, "tgLang": u.LanguageCode, "chatId": m.Chat.ID, "bot": true})

	cmd, _, _ := strings.Cut(strings.TrimSpace(m.Text), " ")
	cmd, _, _ = strings.Cut(cmd, "@")
	saved := b.savedLang(ctx, u.ID)
	lang := saved
	if lang == "" {
		lang = pickLang(u.LanguageCode)
	}

	switch cmd {
	case "/lang", "/language":
		b.sendScreen(ctx, m.Chat.ID, pickerScreen(saved, saved != ""))
	case "/help", "/about":
		b.sendScreen(ctx, m.Chat.ID, b.aboutScreen(lang))
	default:
		// Новичок сначала выбирает язык
		if saved == "" {
			b.sendScreen(ctx, m.Chat.ID, pickerScreen("", false))
			return
		}
		b.setChatMenu(ctx, m.Chat.ID, lang)
		b.sendScreen(ctx, m.Chat.ID, b.homeScreen(lang, u.FirstName, admin))
	}
}

func (b *Bot) handleCallback(ctx context.Context, c *Callback) {
	// Сразу гасим «часики» на кнопке — интерфейс не должен подвисать
	go b.call(context.Background(), "answerCallbackQuery", map[string]any{"callback_query_id": c.ID})
	if c.Message == nil {
		return
	}
	admin := c.From.ID == b.adminID
	switch {
	case strings.HasPrefix(c.Data, "setlang:"):
		nl := strings.TrimPrefix(c.Data, "setlang:")
		if _, ok := T[nl]; !ok {
			return
		}
		b.fire(ctx, fmt.Sprintf("/internal/users/tg%d/lang", c.From.ID), map[string]string{"lang": nl})
		b.editScreen(ctx, c.Message, b.homeScreen(nl, c.From.FirstName, admin))
		go b.setChatMenu(context.Background(), c.Message.Chat.ID, nl)
	case c.Data == "lang":
		b.editScreen(ctx, c.Message, pickerScreen(b.langOf(ctx, c.From), true))
	case c.Data == "about":
		b.editScreen(ctx, c.Message, b.aboutScreen(b.langOf(ctx, c.From)))
	case c.Data == "home":
		b.editScreen(ctx, c.Message, b.homeScreen(b.langOf(ctx, c.From), c.From.FirstName, admin))
	}
}

// handleMember отмечает вступления и выходы из канала — для статистики в админ-панели.
func (b *Bot) handleMember(ctx context.Context, m *MemberUpdate) {
	if !strings.EqualFold("@"+m.Chat.Username, b.channel) {
		return
	}
	was := m.Old.Status == "member" || m.Old.Status == "administrator" || m.Old.Status == "creator"
	now := m.New.Status == "member" || m.New.Status == "administrator" || m.New.Status == "creator"
	kind := ""
	switch {
	case !was && now:
		kind = "channel_join"
	case was && !now:
		kind = "channel_leave"
	default:
		return
	}
	u := m.New.User
	b.fire(ctx, "/internal/events", map[string]any{"kind": kind, "user": fmt.Sprintf("tg%d", u.ID), "name": u.FirstName})
}

// dispatch обрабатывает апдейт в отдельной горутине; внутри одного чата — по порядку.
func (b *Bot) dispatch(u Update) {
	var chat int64
	switch {
	case u.Message != nil:
		chat = u.Message.Chat.ID
	case u.Callback != nil && u.Callback.Message != nil:
		chat = u.Callback.Message.Chat.ID
	case u.Member != nil:
		chat = u.Member.Chat.ID
	}
	b.sem <- struct{}{}
	go func() {
		defer func() { <-b.sem }()
		defer func() {
			if r := recover(); r != nil {
				b.log.Error("panic", "r", r)
			}
		}()
		lk, _ := b.chatLocks.LoadOrStore(chat, &sync.Mutex{})
		mu := lk.(*sync.Mutex)
		mu.Lock()
		defer mu.Unlock()
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		if u.Message != nil {
			b.handleMessage(ctx, u.Message)
		} else if u.Callback != nil {
			b.handleCallback(ctx, u.Callback)
		} else if u.Member != nil {
			b.handleMember(ctx, u.Member)
		}
	}()
}

// callRetry повторяет запрос, если Telegram просит подождать (429).
func (b *Bot) callRetry(ctx context.Context, method string, params any) error {
	for attempt := 0; attempt < 4; attempt++ {
		_, err := b.call(ctx, method, params)
		if err == nil || !strings.Contains(err.Error(), "Too Many Requests") {
			return err
		}
		wait := 3
		if i := strings.LastIndex(err.Error(), "retry after "); i >= 0 {
			if n, e := strconv.Atoi(strings.TrimSpace(err.Error()[i+12:])); e == nil {
				wait = n + 1
			}
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(time.Duration(wait) * time.Second):
		}
	}
	return fmt.Errorf("%s: gave up after retries", method)
}

// setupVersion меняйте, когда правите тексты команд и описаний.
const setupVersion = "v4"

// setup настраивает команды и описания бота на всех языках — один раз на версию.
func (b *Bot) setup(ctx context.Context, marker string) {
	if raw, err := os.ReadFile(marker); err == nil && strings.TrimSpace(string(raw)) == setupVersion {
		b.setChatMenu(ctx, 0, "en")
		return
	}
	for _, l := range langOrder {
		if l == "zh-Hant" {
			continue // у Telegram один код «zh» — используем упрощённый
		}
		t := T[l]
		code := tgLangCode(l)
		cmds := []map[string]string{
			{"command": "start", "description": t.CmdStart},
			{"command": "play", "description": t.CmdPlay},
			{"command": "lang", "description": t.CmdLang},
			{"command": "help", "description": t.CmdHelp},
		}
		p := map[string]any{"commands": cmds}
		d := map[string]any{"description": t.Description}
		s := map[string]any{"short_description": t.Short}
		if l != "en" {
			p["language_code"], d["language_code"], s["language_code"] = code, code, code
		}
		for _, step := range []struct {
			m string
			v any
		}{{"setMyCommands", p}, {"setMyDescription", d}, {"setMyShortDescription", s}} {
			if err := b.callRetry(ctx, step.m, step.v); err != nil {
				b.log.Warn(step.m, "lang", l, "err", err)
			}
			time.Sleep(350 * time.Millisecond)
		}
	}
	if b.adminID != 0 {
		_ = b.callRetry(ctx, "deleteMyCommands", map[string]any{"scope": map[string]any{"type": "chat", "chat_id": b.adminID}})
	}
	b.setChatMenu(ctx, 0, "en")
	_ = os.WriteFile(marker, []byte(setupVersion), 0o600)
	b.log.Info("bot profile configured", "version", setupVersion)
}

func main() {
	config.Load()
	root := config.Root()
	admin, _ := strconv.ParseInt(config.Get("ADMIN_ID", "0"), 10, 64)
	b := &Bot{
		token:       config.Must("BOT_TOKEN"),
		usersURL:    config.Get("USERS_URL", "http://127.0.0.1:8083"),
		internalKey: config.Must("INTERNAL_KEY"),
		urlFile:     config.Get("PUBLIC_URL_FILE", root+"/.run/public_url"),
		adminID:     admin,
		channel:     config.Get("CHANNEL", "@oneineightb"),
		api:         &http.Client{Timeout: 20 * time.Second},
		poll:        &http.Client{Timeout: 65 * time.Second},
		internal:    &http.Client{Timeout: 4 * time.Second},
		log:         slog.New(slog.NewTextHandler(os.Stdout, nil)).With("svc", "bot"),
		banner:      banner(),
		sem:         make(chan struct{}, 64),
	}
	b.refreshURL()

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	me, err := b.call(ctx, "getMe", nil)
	if err != nil {
		b.log.Error("getMe failed — check BOT_TOKEN", "err", err)
		os.Exit(1)
	}
	b.log.Info("bot started", "me", string(me), "url", b.appURL("en"))
	go b.setup(ctx, root+"/.run/bot_setup")

	if config.Get("BOT_MODE", "polling") == "webhook" {
		b.serveWebhook(ctx, config.Get("BOT_ADDR", "127.0.0.1:8084"))
		b.log.Info("bot stopped")
		return
	}
	_, _ = b.call(ctx, "deleteWebhook", map[string]any{"drop_pending_updates": false})

	// Туннель может смениться — следим за адресом и обновляем кнопку меню
	go func() {
		t := time.NewTicker(10 * time.Second)
		defer t.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-t.C:
				if b.refreshURL() {
					b.log.Info("public url changed", "url", b.appURL("en"))
					b.setChatMenu(ctx, 0, "en")
				}
			}
		}
	}()

	var offset int64
	for ctx.Err() == nil {
		raw, err := b.call(ctx, "getUpdates", map[string]any{"offset": offset, "timeout": 50, "allowed_updates": []string{"message", "callback_query", "chat_member"}})
		if err != nil {
			if ctx.Err() != nil {
				break
			}
			b.log.Warn("getUpdates", "err", err)
			time.Sleep(2 * time.Second)
			continue
		}
		var ups []Update
		if err := json.Unmarshal(raw, &ups); err != nil {
			continue
		}
		for _, u := range ups {
			offset = u.UpdateID + 1
			b.dispatch(u)
		}
	}
	b.log.Info("bot stopped")
}
