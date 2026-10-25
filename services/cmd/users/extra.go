package main

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"

	"oneineight/internal/config"
	"oneineight/internal/httpx"
	"oneineight/internal/session"
	"oneineight/internal/tgapi"
)

type extraCfg struct {
	secret      string
	internalKey string
	channel     string
	adminID     string // главный админ из окружения — через базу его не снять
	urlFile     string
	shareDir    string
	tg          *tgapi.Client
}

func randID(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func publicURL(file string) string {
	// В облаке адрес приходит из окружения, локально — из файла туннеля
	if u := config.Get("PUBLIC_URL", ""); u != "" {
		return strings.TrimRight(u, "/")
	}
	raw, err := os.ReadFile(file)
	if err != nil {
		return ""
	}
	return strings.TrimRight(strings.TrimSpace(string(raw)), "/")
}

func tgID(uid string) (int64, bool) {
	if !strings.HasPrefix(uid, "tg") {
		return 0, false
	}
	n, err := strconv.ParseInt(uid[2:], 10, 64)
	return n, err == nil
}

// Кэш числа подписчиков канала, чтобы не дёргать Telegram на каждый запрос
type memberCache struct {
	mu  sync.Mutex
	n   int
	at  time.Time
	err error
}

func (m *memberCache) get(ctx context.Context, tg *tgapi.Client, ch string) int {
	m.mu.Lock()
	defer m.mu.Unlock()
	if time.Since(m.at) < time.Minute {
		return m.n
	}
	n, err := tg.MemberCount(ctx, ch)
	if err == nil {
		m.n = n
	}
	m.at, m.err = time.Now(), err
	return m.n
}

func (s *server) routesExtra(mux *http.ServeMux, cfg extraCfg) {
	members := &memberCache{}
	authed := func(next func(w http.ResponseWriter, r *http.Request, c session.Claims)) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			c, err := session.FromRequest(cfg.secret, r)
			if err != nil || !c.Captcha {
				httpx.Error(w, http.StatusUnauthorized, "unauthorized")
				return
			}
			s.ensureUser(r.Context(), c.UID)
			next(w, r, c)
		}
	}

	// ——— события от других сервисов (бот: вступления в канал) ———
	mux.HandleFunc("POST /internal/events", httpx.Internal(cfg.internalKey, func(w http.ResponseWriter, r *http.Request) {
		var e struct {
			Kind    string         `json:"kind"`
			User    string         `json:"user"`
			Name    string         `json:"name"`
			Country string         `json:"country"`
			Payload map[string]any `json:"payload"`
		}
		if err := httpx.Decode(r, &e, 4<<10); err != nil || e.Kind == "" {
			httpx.Error(w, 400, "bad event")
			return
		}
		if e.User != "" {
			_, _ = s.db.Exec(r.Context(), `insert into users(id,name) values($1,$2) on conflict (id) do update set name=coalesce(nullif(excluded.name,''),users.name)`, e.User, e.Name)
		}
		p := e.Payload
		if p == nil {
			p = map[string]any{}
		}
		if e.User != "" {
			p = s.who(r.Context(), e.User, p)
		}
		s.addEvent(r.Context(), e.Kind, e.User, e.Country, p)
		httpx.JSON(w, 200, map[string]bool{"ok": true})
	}))

	// ——— админ-панель ———
	mux.HandleFunc("GET /api/users/admin", authed(func(w http.ResponseWriter, r *http.Request, c session.Claims) {
		// метка в сессии — для интерфейса, а право сверяем с базой на каждом запросе:
		// снятый админ теряет доступ сразу, а не когда истечёт сессия
		if !c.Admin || !s.isAdmin(r.Context(), c.UID, cfg.adminID) {
			httpx.Error(w, http.StatusForbidden, "admins only")
			return
		}
		st, err := s.adminFull(r.Context())
		if err != nil {
			httpx.Error(w, 500, err.Error())
			return
		}
		st["channelMembers"] = members.get(r.Context(), cfg.tg, cfg.channel)
		st["channel"] = cfg.channel
		httpx.JSON(w, 200, st)
	}))

	// ——— пульс жизни: возраст и город, чтобы находить соседей ———
	mux.HandleFunc("POST /api/users/me/lives/beat", authed(func(w http.ResponseWriter, r *http.Request, c session.Claims) {
		var b struct {
			ID        string `json:"id"`
			Age       int    `json:"age"`
			Residence string `json:"residence"`
			City      int    `json:"city"`
		}
		if err := httpx.Decode(r, &b, 2<<10); err != nil || b.ID == "" || len(b.Residence) > 3 {
			httpx.Error(w, 400, "bad json")
			return
		}
		_, _ = s.db.Exec(r.Context(), `update lives set cur_age=$3, residence=$4, city=$5, updated_at=now() where id=$1 and user_id=$2 and died_at is null`,
			b.ID, c.UID, b.Age, b.Residence, b.City)
		httpx.JSON(w, 200, map[string]bool{"ok": true})
	}))

	// ——— поиск другого игрока поблизости для знакомства ———
	mux.HandleFunc("GET /api/users/me/match", authed(func(w http.ResponseWriter, r *http.Request, c session.Claims) {
		q := r.URL.Query()
		country := q.Get("country")
		city, _ := strconv.Atoi(q.Get("city"))
		sex := q.Get("sex")
		age, _ := strconv.Atoi(q.Get("age"))
		var m struct {
			LifeID string `json:"lifeId"`
			Name   string `json:"name"`
			Sex    string `json:"sex"`
			Age    int    `json:"age"`
			City   int    `json:"city"`
			Player string `json:"player"`
			Photo  string `json:"photo"`
		}
		err := s.db.QueryRow(r.Context(), `
		  select l.id, l.name, l.sex, l.cur_age, l.city, u.name, u.photo_url
		  from lives l join users u on u.id = l.user_id
		  where l.user_id <> $1 and l.died_at is null and l.residence = $2 and l.sex = $3
		    and l.partner_life is null and l.updated_at > now() - interval '1 day'
		    and abs(l.cur_age - $4) <= 8 and l.cur_age >= 18
		  order by (l.city = $5) desc, abs(l.cur_age - $4), random() limit 1`,
			c.UID, country, sex, age, city).Scan(&m.LifeID, &m.Name, &m.Sex, &m.Age, &m.City, &m.Player, &m.Photo)
		if err != nil {
			httpx.JSON(w, 200, map[string]any{"found": false})
			return
		}
		if first, _, _ := strings.Cut(m.Player, " "); first != "" {
			m.Player = first
		}
		httpx.JSON(w, 200, map[string]any{"found": true, "match": m})
	}))

	// ——— связь двух жизней: знакомство или свадьба ———
	mux.HandleFunc("POST /api/users/me/bonds", authed(func(w http.ResponseWriter, r *http.Request, c session.Claims) {
		var b struct {
			Kind      string `json:"kind"`
			LifeID    string `json:"lifeId"`
			OtherLife string `json:"otherLifeId"`
			Country   string `json:"country"`
			City      int    `json:"city"`
		}
		if err := httpx.Decode(r, &b, 2<<10); err != nil || (b.Kind != "meet" && b.Kind != "wedding") {
			httpx.Error(w, 400, "bad json")
			return
		}
		var otherUser, otherName, myName string
		if err := s.db.QueryRow(r.Context(), `select user_id, name from lives where id=$1`, b.OtherLife).Scan(&otherUser, &otherName); err != nil || otherUser == c.UID {
			httpx.Error(w, 404, "no such life")
			return
		}
		_ = s.db.QueryRow(r.Context(), `select name from lives where id=$1 and user_id=$2`, b.LifeID, c.UID).Scan(&myName)
		_, _ = s.db.Exec(r.Context(), `insert into bonds(kind,a_user,a_life,b_user,b_life,country,city) values($1,$2,$3,$4,$5,$6,$7)`,
			b.Kind, c.UID, b.LifeID, otherUser, b.OtherLife, b.Country, b.City)
		if b.Kind == "wedding" {
			_, _ = s.db.Exec(r.Context(), `update lives set partner_life=$2 where id=$1`, b.LifeID, b.OtherLife)
			_, _ = s.db.Exec(r.Context(), `update lives set partner_life=$2 where id=$1`, b.OtherLife, b.LifeID)
		}
		p := s.who(r.Context(), c.UID, map[string]any{"a": myName, "b": otherName})
		var bp, bph string
		_ = s.db.QueryRow(r.Context(), `select name, photo_url from users where id=$1`, otherUser).Scan(&bp, &bph)
		if first, _, _ := strings.Cut(bp, " "); first != "" {
			p["name2"] = first
		}
		if bph != "" {
			p["photo2"] = bph
		}
		s.addEvent(r.Context(), b.Kind, c.UID, b.Country, p)
		// Пишем второму игроку в Telegram
		if id, ok := tgID(otherUser); ok {
			who := fmt.Sprint(p["name"])
			text := fmt.Sprintf("💞 <b>%s</b> — персонаж игрока %s — познакомился с вашим персонажем <b>%s</b>. Откройте игру, чтобы узнать, что будет дальше.", myName, who, otherName)
			if b.Kind == "wedding" {
				text = fmt.Sprintf("💍 Свадьба! <b>%s</b> (игрок %s) и ваш персонаж <b>%s</b> теперь вместе.", myName, who, otherName)
			}
			go func() {
				ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
				defer cancel()
				_ = cfg.tg.Call(ctx, "sendMessage", map[string]any{"chat_id": id, "text": text, "parse_mode": "HTML"}, nil)
			}()
		}
		httpx.JSON(w, 200, map[string]bool{"ok": true})
	}))

	// ——— новые связи для меня (второй стороны) ———
	mux.HandleFunc("GET /api/users/me/bonds", authed(func(w http.ResponseWriter, r *http.Request, c session.Claims) {
		rows, err := s.db.Query(r.Context(), `
		  update bonds b set seen_by_b = true
		  from lives la, users ua
		  where b.b_user = $1 and not b.seen_by_b and la.id = b.a_life and ua.id = b.a_user
		  returning b.kind, b.b_life, b.a_life, la.name, la.sex, la.cur_age, ua.name, ua.photo_url, b.city`, c.UID)
		if err != nil {
			httpx.JSON(w, 200, []any{})
			return
		}
		type bond struct {
			Kind   string `json:"kind"`
			MyLife string `json:"myLife"`
			Life   string `json:"lifeId"`
			Name   string `json:"name"`
			Sex    string `json:"sex"`
			Age    int    `json:"age"`
			Player string `json:"player"`
			Photo  string `json:"photo"`
			City   int    `json:"city"`
		}
		out, _ := pgx.CollectRows(rows, func(row pgx.CollectableRow) (bond, error) {
			var b bond
			err := row.Scan(&b.Kind, &b.MyLife, &b.Life, &b.Name, &b.Sex, &b.Age, &b.Player, &b.Photo, &b.City)
			if first, _, _ := strings.Cut(b.Player, " "); first != "" {
				b.Player = first
			}
			return b, err
		})
		if out == nil {
			out = []bond{}
		}
		httpx.JSON(w, 200, out)
	}))

	// ——— PNG-отчёт о жизни → готовое сообщение для пересылки в любой чат ———
	_ = os.MkdirAll(cfg.shareDir, 0o755)
	mux.HandleFunc("POST /api/users/me/share", authed(func(w http.ResponseWriter, r *http.Request, c session.Claims) {
		var b struct {
			PNG     string `json:"png"`
			Caption string `json:"caption"`
		}
		if err := httpx.Decode(r, &b, 6<<20); err != nil {
			httpx.Error(w, 400, "bad json")
			return
		}
		raw, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(b.PNG, "data:image/png;base64,"))
		if err != nil || len(raw) < 8 || string(raw[1:4]) != "PNG" {
			httpx.Error(w, 400, "not a png")
			return
		}
		name := randID(12) + ".png"
		if err := os.WriteFile(filepath.Join(cfg.shareDir, name), raw, 0o644); err != nil {
			httpx.Error(w, 500, "save failed")
			return
		}
		base := publicURL(cfg.urlFile)
		out := map[string]any{"url": "/share/" + name}
		id, ok := tgID(c.UID)
		if !ok || base == "" {
			httpx.JSON(w, 200, out)
			return
		}
		photo := base + "/share/" + name
		caption := b.Caption
		if len([]rune(caption)) > 900 {
			caption = string([]rune(caption)[:900])
		}
		var prepared struct {
			ID string `json:"id"`
		}
		err = cfg.tg.Call(r.Context(), "savePreparedInlineMessage", map[string]any{
			"user_id": id,
			"result": map[string]any{
				"type": "photo", "id": randID(8), "photo_url": photo, "thumbnail_url": photo,
				"caption": caption, "parse_mode": "HTML",
			},
			"allow_user_chats": true, "allow_group_chats": true, "allow_channel_chats": true, "allow_bot_chats": false,
		}, &prepared)
		if err != nil {
			out["error"] = err.Error()
		} else {
			out["preparedId"] = prepared.ID
		}
		s.addEvent(r.Context(), "share", c.UID, "", nil)
		httpx.JSON(w, 200, out)
	}))
}

// adminFull — подробная статистика для админ-панели в веб-приложении.
func (s *server) adminFull(ctx context.Context) (map[string]any, error) {
	out := map[string]any{}
	var users, tg, guests, new24, newToday, newYest, new7, online, active24, captcha, bot int
	err := s.db.QueryRow(ctx, `select
	  (select count(*) from users),
	  (select count(*) from users where telegram_id is not null),
	  (select count(*) from users where telegram_id is null),
	  (select count(*) from users where first_seen > now() - interval '1 day'),
	  (select count(*) from users where first_seen >= date_trunc('day', now())),
	  (select count(*) from users where first_seen >= date_trunc('day', now()) - interval '1 day' and first_seen < date_trunc('day', now())),
	  (select count(*) from users where first_seen > now() - interval '7 days'),
	  (select count(*) from users where last_seen > now() - interval '5 minutes'),
	  (select count(*) from users where last_seen > now() - interval '1 day'),
	  (select count(*) from users where captcha_at is not null),
	  (select count(*) from users where bot_started)`).
		Scan(&users, &tg, &guests, &new24, &newToday, &newYest, &new7, &online, &active24, &captcha, &bot)
	if err != nil {
		return nil, err
	}
	out["users"], out["telegram"], out["guests"] = users, tg, guests
	out["new24h"], out["newToday"], out["newYesterday"], out["new7d"] = new24, newToday, newYest, new7
	out["online"], out["active24h"], out["captcha"], out["botStarts"] = online, active24, captcha, bot

	// Счётчики событий: сегодня / вчера / 7 дней
	rows, err := s.db.Query(ctx, `select kind,
	    count(*) filter (where created_at >= date_trunc('day', now())),
	    count(*) filter (where created_at >= date_trunc('day', now()) - interval '1 day' and created_at < date_trunc('day', now())),
	    count(*) filter (where created_at > now() - interval '7 days'),
	    count(distinct user_id) filter (where created_at >= date_trunc('day', now())),
	    count(distinct user_id) filter (where created_at >= date_trunc('day', now()) - interval '1 day' and created_at < date_trunc('day', now())),
	    count(*)
	  from events group by kind`)
	if err == nil {
		kinds := map[string]map[string]int{}
		for rows.Next() {
			var k string
			var t, y, w7, ut, uy, all int
			if rows.Scan(&k, &t, &y, &w7, &ut, &uy, &all) == nil {
				kinds[k] = map[string]int{"today": t, "yesterday": y, "week": w7, "uniqueToday": ut, "uniqueYesterday": uy, "total": all}
			}
		}
		rows.Close()
		out["events"] = kinds
	}

	var lives, finished, living int
	var avgAge, avgExp float64
	_ = s.db.QueryRow(ctx, `select count(*), count(*) filter (where died_at is not null), count(*) filter (where died_at is null),
	  coalesce(avg(age) filter (where died_at is not null), 0), coalesce(avg(expectancy) filter (where died_at is not null), 0) from lives`).
		Scan(&lives, &finished, &living, &avgAge, &avgExp)
	out["lives"], out["livesFinished"], out["livesInProgress"], out["avgDeathAge"], out["avgExpectancy"] = lives, finished, living, avgAge, avgExp

	series := func(q string) []kv {
		r, err := s.db.Query(ctx, q)
		if err != nil {
			return nil
		}
		o, _ := pgx.CollectRows(r, pgx.RowToStructByPos[kv])
		return o
	}
	out["dailyUsers"] = series(`select to_char(d, 'DD.MM'), (select count(*) from users where first_seen >= d and first_seen < d + interval '1 day')::int
	  from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d order by d`)
	out["dailyVisits"] = series(`select to_char(d, 'DD.MM'), (select count(*) from events where kind='visit' and created_at >= d and created_at < d + interval '1 day')::int
	  from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d order by d`)
	out["dailyJoins"] = series(`select to_char(d, 'DD.MM'), (select count(*) from events where kind='channel_join' and created_at >= d and created_at < d + interval '1 day')::int
	  from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d order by d`)
	out["hourly"] = series(`select to_char(h, 'HH24'), (select count(*) from events where kind in ('visit','birth','death') and created_at >= h and created_at < h + interval '1 hour')::int
	  from generate_series(date_trunc('hour', now()) - interval '23 hours', date_trunc('hour', now()), interval '1 hour') h order by h`)
	out["countries"] = series(`select country, count(*)::int from lives group by 1 order by 2 desc limit 8`)
	out["causes"] = series(`select cause, count(*)::int from lives where died_at is not null and cause <> '' group by 1 order by 2 desc limit 6`)
	out["langs"] = series(`select coalesce(nullif(lang,''), nullif(tg_lang,''), '—'), count(*)::int from users group by 1 order by 2 desc limit 8`)
	out["deathAges"] = series(`select case when age < 5 then '0–4' when age < 30 then '5–29' when age < 60 then '30–59' when age < 80 then '60–79' else '80+' end,
	  count(*)::int from lives where died_at is not null group by 1 order by 1`)

	r, err := s.db.Query(ctx, `select id, kind, country, payload, created_at from events order by id desc limit 20`)
	if err == nil {
		recent, _ := pgx.CollectRows(r, func(row pgx.CollectableRow) (Event, error) {
			var e Event
			var p []byte
			err := row.Scan(&e.ID, &e.Kind, &e.Country, &p, &e.At)
			_ = json.Unmarshal(p, &e.Payload)
			return e, err
		})
		out["recent"] = recent
	}
	return out, nil
}

// isAdmin — главный админ из ADMIN_ID или игрок с is_admin в базе.
func (s *server) isAdmin(ctx context.Context, uid, adminID string) bool {
	if adminID != "" && uid == "tg"+adminID {
		return true
	}
	var ok bool
	_ = s.db.QueryRow(ctx, `select is_admin from users where id=$1`, uid).Scan(&ok)
	return ok
}
