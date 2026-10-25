// auth — выдаёт сессии: проверяет подпись initData от Telegram
// или создаёт гостевую сессию для тех, кто открыл игру в браузере.
package main

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"oneineight/internal/config"
	"oneineight/internal/httpx"
	"oneineight/internal/session"
	"oneineight/internal/tgapi"
	"oneineight/internal/tgauth"
)

const sessionTTL = 7 * 24 * time.Hour

type userInfo struct {
	CaptchaAt int64  `json:"captchaAt"`
	Lang      string `json:"lang"`
	Admin     bool   `json:"admin"`
}

func main() {
	config.Load()
	secret := config.Must("SESSION_SECRET")
	botToken := config.Must("BOT_TOKEN")
	internalKey := config.Must("INTERNAL_KEY")
	usersURL := config.Get("USERS_URL", "http://127.0.0.1:8083")
	limiter := httpx.NewLimiter(1, 10)
	adminID := config.Get("ADMIN_ID", "")
	channel := config.Get("CHANNEL", "@oneineightb")
	tg := tgapi.New(botToken)

	// Спрашиваем сервис пользователей: проходил ли человек капчу раньше
	lookup := func(uid string) (userInfo, bool) {
		req, _ := http.NewRequest("GET", usersURL+"/internal/users/"+uid, nil)
		req.Header.Set("X-Internal-Key", internalKey)
		res, err := httpx.Client.Do(req)
		if err != nil {
			return userInfo{}, false
		}
		defer res.Body.Close()
		if res.StatusCode != 200 {
			return userInfo{}, false
		}
		var u userInfo
		_ = json.NewDecoder(res.Body).Decode(&u)
		return u, true
	}
	seen := func(uid, name, lang, photo string) {
		body, _ := json.Marshal(map[string]any{"name": name, "tgLang": lang, "photo": photo, "visit": true})
		req, _ := http.NewRequest("POST", usersURL+"/internal/users/"+uid+"/seen", bytes.NewReader(body))
		req.Header.Set("X-Internal-Key", internalKey)
		if res, err := httpx.Client.Do(req); err == nil {
			res.Body.Close()
		}
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", httpx.Health)

	mux.HandleFunc("POST /api/auth/session", func(w http.ResponseWriter, r *http.Request) {
		if !limiter.Allow(httpx.ClientIP(r)) {
			httpx.Error(w, http.StatusTooManyRequests, "slow down")
			return
		}
		var body struct {
			InitData string `json:"initData"`
		}
		if err := httpx.Decode(r, &body, 16<<10); err != nil {
			httpx.Error(w, 400, "bad json")
			return
		}
		prev, prevErr := session.FromRequest(secret, r)

		var c session.Claims
		photo, savedLang := "", ""
		if body.InitData != "" {
			u, err := tgauth.Validate(body.InitData, botToken, 24*time.Hour)
			if err != nil {
				httpx.Error(w, http.StatusUnauthorized, "telegram signature invalid")
				return
			}
			name := strings.TrimSpace(u.FirstName + " " + u.LastName)
			c = session.Claims{UID: fmt.Sprintf("tg%d", u.ID), Name: name, Telegram: true, Lang: u.LanguageCode}
			c.Admin = adminID != "" && fmt.Sprint(u.ID) == adminID
			if strings.HasPrefix(u.PhotoURL, "https://") {
				photo = u.PhotoURL
			}
			// Капчу проходят один раз — дальше Telegram-аккаунт считается проверенным
			if info, ok := lookup(c.UID); ok {
				c.Captcha = info.CaptchaAt > 0
				savedLang = info.Lang
				// админ из окружения или выданный в базе (users.is_admin)
				c.Admin = c.Admin || info.Admin
			}
		} else if prevErr == nil && !prev.Telegram {
			c = prev
		} else {
			b := make([]byte, 8)
			_, _ = rand.Read(b)
			c = session.Claims{UID: "guest" + hex.EncodeToString(b)}
		}
		if prevErr == nil && prev.UID == c.UID && prev.Captcha {
			c.Captcha = true
		}
		go seen(c.UID, c.Name, c.Lang, photo)
		tok, err := session.Issue(secret, c, sessionTTL)
		if err != nil {
			httpx.Error(w, 500, "issue failed")
			return
		}
		httpx.JSON(w, 200, map[string]any{
			"token":   tok,
			"captcha": c.Captcha,
			"lang":    savedLang,
			"admin":   c.Admin,
			"user":    map[string]any{"id": c.UID, "name": c.Name, "telegram": c.Telegram},
		})
	})

	// Проверка подписки на канал (бот — администратор канала)
	mux.HandleFunc("POST /api/auth/channel", func(w http.ResponseWriter, r *http.Request) {
		c, err := session.FromRequest(secret, r)
		if err != nil {
			httpx.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		name := strings.TrimPrefix(channel, "@")
		out := map[string]any{"channel": "@" + name, "url": "https://t.me/" + name}
		id, err := strconv.ParseInt(strings.TrimPrefix(c.UID, "tg"), 10, 64)
		if !c.Telegram || err != nil {
			// В браузере без Telegram проверить подписку нельзя — не блокируем
			out["subscribed"], out["skip"] = true, true
			httpx.JSON(w, 200, out)
			return
		}
		ok, err := tg.IsMember(r.Context(), channel, id)
		if err != nil {
			httpx.Error(w, http.StatusBadGateway, "check failed")
			return
		}
		out["subscribed"] = ok
		httpx.JSON(w, 200, out)
	})

	httpx.Serve("auth", config.Get("AUTH_ADDR", "127.0.0.1:8081"), mux)
}
