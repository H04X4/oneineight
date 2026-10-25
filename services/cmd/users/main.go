// users — профили игроков, прожитые жизни и поток живых событий.
// Хранилище — PostgreSQL; события раздаются браузерам через SSE.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"oneineight/internal/config"
	"oneineight/internal/db"
	"oneineight/internal/httpx"
	"oneineight/internal/session"
	"oneineight/internal/tgapi"
)

var allowedLang = map[string]bool{"en": true, "ko": true, "ja": true, "zh-Hant": true, "zh-Hans": true, "vi": true, "fr": true, "th": true, "es": true, "de": true, "pt": true, "ru": true, "tr": true, "id": true, "it": true}

// Event — то, что видят все на глобусе: кто-то зашёл, родился, умер.
type Event struct {
	ID      int64          `json:"id"`
	Kind    string         `json:"kind"`
	Country string         `json:"country,omitempty"`
	Payload map[string]any `json:"payload,omitempty"`
	At      time.Time      `json:"at"`
}

// liveKinds — события, которые новый зритель видит в ленте сразу при подключении.
var liveKinds = map[string]bool{"birth": true, "death": true, "visit": true, "meet": true, "wedding": true, "channel_join": true}

const recentMax = 24

// hub рассылает новые события всем подписчикам SSE и помнит последние —
// подключение к ленте обходится без запроса к базе.
type hub struct {
	mu     sync.Mutex
	subs   map[chan Event]struct{}
	recent []Event // новые в начале
}

func (h *hub) snapshot() []Event {
	h.mu.Lock()
	defer h.mu.Unlock()
	return append(make([]Event, 0, len(h.recent)), h.recent...)
}

func (h *hub) sub() chan Event {
	ch := make(chan Event, 32)
	h.mu.Lock()
	h.subs[ch] = struct{}{}
	h.mu.Unlock()
	return ch
}

func (h *hub) unsub(ch chan Event) {
	h.mu.Lock()
	delete(h.subs, ch)
	h.mu.Unlock()
}

func recentEvents(ctx context.Context, pool *pgxpool.Pool) []Event {
	rows, err := pool.Query(ctx, `select id, kind, country, payload, created_at from events
	  where kind in ('birth','death','visit','meet','wedding','channel_join') order by id desc limit $1`, recentMax)
	if err != nil {
		return nil
	}
	recent, _ := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Event, error) {
		var e Event
		var p []byte
		err := row.Scan(&e.ID, &e.Kind, &e.Country, &p, &e.At)
		_ = json.Unmarshal(p, &e.Payload)
		return e, err
	})
	return recent
}

func (h *hub) publish(e Event) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if liveKinds[e.Kind] {
		h.recent = append([]Event{e}, h.recent...)
		if len(h.recent) > recentMax {
			h.recent = h.recent[:recentMax]
		}
	}
	for ch := range h.subs {
		select {
		case ch <- e:
		default: // медленный клиент — пропускаем, чтобы никого не тормозить
		}
	}
}

type server struct {
	db  *pgxpool.Pool
	hub *hub
	log *slog.Logger
}

func (s *server) ensureUser(ctx context.Context, id string) {
	_, _ = s.db.Exec(ctx, `insert into users(id) values($1) on conflict (id) do nothing`, id)
}

func (s *server) addEvent(ctx context.Context, kind, uid, country string, payload map[string]any) {
	if payload == nil {
		payload = map[string]any{}
	}
	b, _ := json.Marshal(payload)
	var e Event
	err := s.db.QueryRow(ctx, `insert into events(kind,user_id,country,payload) values($1,$2,$3,$4) returning id, created_at`,
		kind, uid, country, b).Scan(&e.ID, &e.At)
	if err != nil {
		s.log.Warn("event insert", "err", err)
		return
	}
	e.Kind, e.Country, e.Payload = kind, country, payload
	s.hub.publish(e)
}

// who добавляет к событию имя и аватарку игрока (только имя, без фамилии и username).
func (s *server) who(ctx context.Context, uid string, p map[string]any) map[string]any {
	var name, photo string
	_ = s.db.QueryRow(ctx, `select name, photo_url from users where id=$1`, uid).Scan(&name, &photo)
	if first, _, _ := strings.Cut(strings.TrimSpace(name), " "); first != "" {
		p["name"] = first
	}
	if photo != "" {
		p["photo"] = photo
	}
	return p
}

type profile struct {
	Lang      string `json:"lang,omitempty"`
	Currency  string `json:"currency,omitempty"`
	Minutes   int    `json:"minutes,omitempty"`
	MyCountry string `json:"myCountry,omitempty"`
	Onboarded bool   `json:"onboarded"`
	Lives     int    `json:"lives"`
}

func (s *server) profile(ctx context.Context, uid string) (profile, error) {
	var p profile
	err := s.db.QueryRow(ctx, `select lang, currency, minutes, my_country, onboarded,
	  (select count(*) from lives where user_id=$1 and died_at is not null) from users where id=$1`, uid).
		Scan(&p.Lang, &p.Currency, &p.Minutes, &p.MyCountry, &p.Onboarded, &p.Lives)
	return p, err
}

func main() {
	config.Load()
	secret := config.Must("SESSION_SECRET")
	internalKey := config.Must("INTERNAL_KEY")
	ctx := context.Background()
	pool, err := db.Open(ctx, config.Must("DATABASE_URL"))
	if err != nil {
		slog.Error("database", "err", err)
		os.Exit(1)
	}
	// после перезапуска лента не пустая: последние события берём из базы один раз
	s := &server{db: pool, hub: &hub{subs: map[chan Event]struct{}{}, recent: recentEvents(ctx, pool)}, log: slog.New(slog.NewTextHandler(os.Stdout, nil)).With("svc", "users")}

	authed := func(next func(w http.ResponseWriter, r *http.Request, c session.Claims)) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			c, err := session.FromRequest(secret, r)
			if err != nil {
				httpx.Error(w, http.StatusUnauthorized, "unauthorized")
				return
			}
			if !c.Captcha {
				httpx.Error(w, http.StatusForbidden, "captcha required")
				return
			}
			s.ensureUser(r.Context(), c.UID)
			next(w, r, c)
		}
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		if err := pool.Ping(r.Context()); err != nil {
			httpx.Error(w, 503, "db down")
			return
		}
		httpx.Health(w, r)
	})

	mux.HandleFunc("GET /api/users/me", authed(func(w http.ResponseWriter, r *http.Request, c session.Claims) {
		_, _ = pool.Exec(r.Context(), `update users set last_seen=now() where id=$1`, c.UID)
		p, err := s.profile(r.Context(), c.UID)
		if err != nil {
			httpx.Error(w, 500, "db")
			return
		}
		httpx.JSON(w, 200, p)
	}))

	mux.HandleFunc("PATCH /api/users/me", authed(func(w http.ResponseWriter, r *http.Request, c session.Claims) {
		var p profile
		if err := httpx.Decode(r, &p, 4<<10); err != nil {
			httpx.Error(w, 400, "bad json")
			return
		}
		lang := ""
		if allowedLang[p.Lang] {
			lang = p.Lang
		}
		cur := ""
		if p.Currency == "rub" || p.Currency == "usd" {
			cur = p.Currency
		}
		mins := 0
		if p.Minutes >= 1 && p.Minutes <= 120 {
			mins = p.Minutes
		}
		country := ""
		if len(p.MyCountry) <= 3 {
			country = p.MyCountry
		}
		_, err := pool.Exec(r.Context(), `update users set
		  lang = coalesce(nullif($2,''), lang),
		  currency = coalesce(nullif($3,''), currency),
		  minutes = case when $4 > 0 then $4 else minutes end,
		  my_country = $5,
		  onboarded = onboarded or $6,
		  name = coalesce(nullif($7,''), name),
		  last_seen = now()
		  where id=$1`, c.UID, lang, cur, mins, country, p.Onboarded, c.Name)
		if err != nil {
			httpx.Error(w, 500, "db")
			return
		}
		out, _ := s.profile(r.Context(), c.UID)
		httpx.JSON(w, 200, out)
	}))

	// Персонаж родился
	mux.HandleFunc("POST /api/users/me/lives/start", authed(func(w http.ResponseWriter, r *http.Request, c session.Claims) {
		var l struct {
			ID        string  `json:"id"`
			Name      string  `json:"name"`
			Country   string  `json:"countryId"`
			Sex       string  `json:"sex"`
			BirthYear int     `json:"birthYear"`
			Expect    float64 `json:"expectancy"`
		}
		if err := httpx.Decode(r, &l, 4<<10); err != nil || l.ID == "" || len(l.Country) > 3 {
			httpx.Error(w, 400, "bad json")
			return
		}
		tag, err := pool.Exec(r.Context(), `insert into lives(id,user_id,name,country,residence,sex,birth_year,expectancy)
		  values($1,$2,$3,$4,$4,$5,$6,$7) on conflict (id) do nothing`, l.ID, c.UID, l.Name, l.Country, l.Sex, l.BirthYear, l.Expect)
		if err != nil {
			httpx.Error(w, 500, "db")
			return
		}
		if tag.RowsAffected() == 1 {
			s.addEvent(r.Context(), "birth", c.UID, l.Country, s.who(r.Context(), c.UID, map[string]any{"sex": l.Sex}))
		}
		httpx.JSON(w, 200, map[string]bool{"ok": true})
	}))

	// Жизнь прожита до конца
	mux.HandleFunc("POST /api/users/me/lives", authed(func(w http.ResponseWriter, r *http.Request, c session.Claims) {
		var l struct {
			ID        string  `json:"id"`
			Name      string  `json:"name"`
			Country   string  `json:"countryId"`
			Residence string  `json:"residence"`
			BirthYear int     `json:"birthYear"`
			DeathYear int     `json:"deathYear"`
			Age       int     `json:"age"`
			Cause     string  `json:"cause"`
			Expect    float64 `json:"expectancy"`
			Edu       string  `json:"edu"`
			Kids      int     `json:"kids"`
		}
		if err := httpx.Decode(r, &l, 8<<10); err != nil || l.ID == "" || len(l.Country) > 3 {
			httpx.Error(w, 400, "bad json")
			return
		}
		tag, err := pool.Exec(r.Context(), `insert into lives(id,user_id,name,country,residence,birth_year,death_year,age,cause,expectancy,edu,kids,died_at)
		  values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,now())
		  on conflict (id) do update set residence=excluded.residence, death_year=excluded.death_year, age=excluded.age,
		    cause=excluded.cause, edu=excluded.edu, kids=excluded.kids, died_at=now()
		  where lives.died_at is null`,
			l.ID, c.UID, l.Name, l.Country, l.Residence, l.BirthYear, l.DeathYear, l.Age, l.Cause, l.Expect, l.Edu, l.Kids)
		if err != nil {
			httpx.Error(w, 500, "db")
			return
		}
		if tag.RowsAffected() == 1 {
			where := l.Residence
			if where == "" {
				where = l.Country
			}
			s.addEvent(r.Context(), "death", c.UID, where, s.who(r.Context(), c.UID, map[string]any{"age": l.Age}))
		}
		httpx.JSON(w, 200, map[string]bool{"ok": true})
	}))

	// Короткая сводка для главного экрана
	// Общие счётчики одни на всех: считаем не чаще раза в 10 секунд, а не на каждый запрос.
	// Пока один запрос обновляет кэш, остальные ждут его, а не идут в базу толпой.
	var stats struct {
		sync.Mutex
		at time.Time
		v  map[string]int
	}
	mux.HandleFunc("GET /api/users/stats", func(w http.ResponseWriter, r *http.Request) {
		stats.Lock()
		defer stats.Unlock()
		if stats.v == nil || time.Since(stats.at) > 10*time.Second {
			var online, living, lives, players int
			err := pool.QueryRow(r.Context(), `select
			  (select count(*) from users where last_seen > now() - interval '5 minutes'),
			  (select count(*) from lives where died_at is null and born_at > now() - interval '2 days'),
			  (select count(*) from lives where died_at is not null),
			  (select count(*) from users)`).Scan(&online, &living, &lives, &players)
			if err == nil {
				stats.v = map[string]int{"online": online, "living": living, "lives": lives, "players": players}
				stats.at = time.Now()
			} else if stats.v == nil {
				stats.v = map[string]int{"online": 0, "living": 0, "lives": 0, "players": 0}
			}
		}
		httpx.JSON(w, 200, stats.v)
	})

	// Живой поток событий для глобуса (Server-Sent Events)
	mux.HandleFunc("GET /api/users/live", func(w http.ResponseWriter, r *http.Request) {
		fl, ok := w.(http.Flusher)
		if !ok {
			httpx.Error(w, 500, "no streaming")
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("X-Accel-Buffering", "no")
		ch := s.hub.sub()
		defer s.hub.unsub(ch)

		b, _ := json.Marshal(s.hub.snapshot())
		fmt.Fprintf(w, "event: init\ndata: %s\n\n", b)
		fl.Flush()
		ping := time.NewTicker(20 * time.Second)
		defer ping.Stop()
		for {
			select {
			case <-r.Context().Done():
				return
			case e := <-ch:
				b, _ := json.Marshal(e)
				fmt.Fprintf(w, "data: %s\n\n", b)
				fl.Flush()
			case <-ping.C:
				fmt.Fprint(w, ": ping\n\n")
				fl.Flush()
			}
		}
	})

	// ——— внутренние ручки для auth, captcha и bot ———
	mux.HandleFunc("GET /internal/users/{id}", httpx.Internal(internalKey, func(w http.ResponseWriter, r *http.Request) {
		var u struct {
			ID        string `json:"id"`
			Lang      string `json:"lang"`
			CaptchaAt int64  `json:"captchaAt"`
			Bot       bool   `json:"botStarted"`
			Admin     bool   `json:"admin"`
		}
		err := pool.QueryRow(r.Context(), `select id, lang, coalesce(extract(epoch from captcha_at)::bigint, 0), bot_started, is_admin from users where id=$1`,
			r.PathValue("id")).Scan(&u.ID, &u.Lang, &u.CaptchaAt, &u.Bot, &u.Admin)
		if err != nil {
			httpx.Error(w, 404, "not found")
			return
		}
		httpx.JSON(w, 200, u)
	}))

	mux.HandleFunc("POST /internal/users/{id}/seen", httpx.Internal(internalKey, func(w http.ResponseWriter, r *http.Request) {
		var p struct {
			Name   string `json:"name"`
			TgLang string `json:"tgLang"`
			Photo  string `json:"photo"`
			ChatID int64  `json:"chatId"`
			Bot    bool   `json:"bot"`
			Visit  bool   `json:"visit"`
		}
		_ = httpx.Decode(r, &p, 4<<10)
		id := r.PathValue("id")
		var tgID *int64
		if n, err := strconv.ParseInt(strings.TrimPrefix(id, "tg"), 10, 64); err == nil && strings.HasPrefix(id, "tg") {
			tgID = &n
		}
		var isNew bool
		err := pool.QueryRow(r.Context(), `insert into users(id,name,telegram_id,tg_lang,chat_id,bot_started,photo_url) values($1,$2,$3,$4,nullif($5,0),$6,$7)
		  on conflict (id) do update set
		    name = coalesce(nullif(excluded.name,''), users.name),
		    photo_url = coalesce(nullif(excluded.photo_url,''), users.photo_url),
		    tg_lang = coalesce(nullif(excluded.tg_lang,''), users.tg_lang),
		    chat_id = coalesce(excluded.chat_id, users.chat_id),
		    bot_started = users.bot_started or excluded.bot_started,
		    last_seen = now()
		  returning (xmax = 0)`, id, p.Name, tgID, p.TgLang, p.ChatID, p.Bot, p.Photo).Scan(&isNew)
		if err != nil {
			httpx.Error(w, 500, "db")
			return
		}
		if p.Visit {
			s.addEvent(r.Context(), "visit", id, "", s.who(r.Context(), id, map[string]any{"new": isNew}))
		}
		if p.Bot && isNew {
			s.addEvent(r.Context(), "bot_start", id, "", nil)
		}
		httpx.JSON(w, 200, map[string]bool{"ok": true, "new": isNew})
	}))

	mux.HandleFunc("POST /internal/users/{id}/captcha", httpx.Internal(internalKey, func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		s.ensureUser(r.Context(), id)
		_, _ = pool.Exec(r.Context(), `update users set captcha_at=now() where id=$1`, id)
		s.addEvent(r.Context(), "captcha", id, "", nil)
		httpx.JSON(w, 200, map[string]bool{"ok": true})
	}))

	mux.HandleFunc("POST /internal/users/{id}/lang", httpx.Internal(internalKey, func(w http.ResponseWriter, r *http.Request) {
		var p struct {
			Lang string `json:"lang"`
		}
		if err := httpx.Decode(r, &p, 1<<10); err != nil || !allowedLang[p.Lang] {
			httpx.Error(w, 400, "bad lang")
			return
		}
		id := r.PathValue("id")
		s.ensureUser(r.Context(), id)
		_, _ = pool.Exec(r.Context(), `update users set lang=$2 where id=$1`, id, p.Lang)
		httpx.JSON(w, 200, map[string]bool{"ok": true})
	}))

	mux.HandleFunc("GET /internal/stats", httpx.Internal(internalKey, func(w http.ResponseWriter, r *http.Request) {
		st, err := adminStats(r.Context(), pool)
		if err != nil {
			httpx.Error(w, 500, err.Error())
			return
		}
		httpx.JSON(w, 200, st)
	}))

	root := config.Root()
	s.routesExtra(mux, extraCfg{
		secret:      secret,
		internalKey: internalKey,
		channel:     config.Get("CHANNEL", "@oneineightb"),
		adminID:     config.Get("ADMIN_ID", ""),
		urlFile:     config.Get("PUBLIC_URL_FILE", root+"/.run/public_url"),
		shareDir:    config.Get("SHARE_DIR", root+"/.run/data/share"),
		tg:          tgapi.New(config.Must("BOT_TOKEN")),
	})

	httpx.Serve("users", config.Get("USERS_ADDR", "127.0.0.1:8083"), mux)
	pool.Close()
}

type kv struct {
	Key   string `json:"key"`
	Count int    `json:"count"`
}

// AdminStats — полная статистика для владельца бота.
type AdminStats struct {
	Users, Telegram, Guests, New24h, New7d, Online5m, Active24h int
	Captcha, BotStarts                                          int
	LivesStarted, LivesToday, LivesFinished, LivesInProgress    int
	AvgDeathAge, AvgExpect                                      float64
	Langs, Countries, Causes, Deaths                            []kv
	Recent                                                      []Event
}

func adminStats(ctx context.Context, pool *pgxpool.Pool) (AdminStats, error) {
	var s AdminStats
	err := pool.QueryRow(ctx, `select
	  (select count(*) from users),
	  (select count(*) from users where telegram_id is not null),
	  (select count(*) from users where telegram_id is null),
	  (select count(*) from users where first_seen > now() - interval '1 day'),
	  (select count(*) from users where first_seen > now() - interval '7 days'),
	  (select count(*) from users where last_seen > now() - interval '5 minutes'),
	  (select count(*) from users where last_seen > now() - interval '1 day'),
	  (select count(*) from users where captcha_at is not null),
	  (select count(*) from users where bot_started),
	  (select count(*) from lives),
	  (select count(*) from lives where born_at > now() - interval '1 day'),
	  (select count(*) from lives where died_at is not null),
	  (select count(*) from lives where died_at is null),
	  coalesce((select avg(age) from lives where died_at is not null), 0),
	  coalesce((select avg(expectancy) from lives where died_at is not null), 0)`).
		Scan(&s.Users, &s.Telegram, &s.Guests, &s.New24h, &s.New7d, &s.Online5m, &s.Active24h, &s.Captcha, &s.BotStarts,
			&s.LivesStarted, &s.LivesToday, &s.LivesFinished, &s.LivesInProgress, &s.AvgDeathAge, &s.AvgExpect)
	if err != nil {
		return s, err
	}
	top := func(q string) []kv {
		rows, err := pool.Query(ctx, q)
		if err != nil {
			return nil
		}
		out, _ := pgx.CollectRows(rows, pgx.RowToStructByPos[kv])
		return out
	}
	s.Langs = top(`select coalesce(nullif(lang,''), nullif(tg_lang,''), '—'), count(*)::int from users group by 1 order by 2 desc limit 6`)
	s.Countries = top(`select country, count(*)::int from lives group by 1 order by 2 desc limit 6`)
	s.Causes = top(`select cause, count(*)::int from lives where died_at is not null and cause <> '' group by 1 order by 2 desc limit 5`)
	s.Deaths = top(`select case when age < 5 then '0–4' when age < 30 then '5–29' when age < 60 then '30–59' when age < 80 then '60–79' else '80+' end,
	  count(*)::int from lives where died_at is not null group by 1 order by 1`)
	rows, err := pool.Query(ctx, `select id, kind, country, payload, created_at from events order by id desc limit 6`)
	if err == nil {
		s.Recent, _ = pgx.CollectRows(rows, func(row pgx.CollectableRow) (Event, error) {
			var e Event
			var p []byte
			err := row.Scan(&e.ID, &e.Kind, &e.Country, &p, &e.At)
			_ = json.Unmarshal(p, &e.Payload)
			return e, err
		})
	}
	return s, nil
}
