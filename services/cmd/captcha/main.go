// captcha — визуальная капча «выберите все звёзды».
// Плитки рисуются на сервере как SVG со случайными поворотами, цветами и шумом;
// правильный ответ никогда не покидает сервис.
package main

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"math"
	mrand "math/rand/v2"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"

	"oneineight/internal/config"
	"oneineight/internal/httpx"
	"oneineight/internal/session"
)

var kinds = []string{"star", "heart", "circle", "triangle", "square", "moon"}

var palette = []string{"#ff375f", "#ff9f0a", "#ffd60a", "#30d158", "#64d2ff", "#0a84ff", "#5e5ce6", "#bf5af2", "#ac8e68"}
var backgrounds = [][2]string{{"#f2f2f7", "#e5e5ea"}, {"#fff1f3", "#ffe0e6"}, {"#eef6ff", "#dbeafe"}, {"#f0fff4", "#dcfce7"}, {"#fffbea", "#fef3c7"}, {"#f5f3ff", "#ede9fe"}}

type challenge struct {
	uid      string
	answer   []int
	attempts int
	expires  time.Time
}

type store struct {
	mu sync.Mutex
	m  map[string]*challenge
}

func (s *store) gc() {
	for range time.Tick(time.Minute) {
		s.mu.Lock()
		for k, c := range s.m {
			if time.Now().After(c.expires) {
				delete(s.m, k)
			}
		}
		s.mu.Unlock()
	}
}

func shape(kind string, cx, cy, size float64, fill string) string {
	switch kind {
	case "circle":
		return fmt.Sprintf(`<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>`, cx, cy, size*0.45, fill)
	case "square":
		s := size * 0.78
		return fmt.Sprintf(`<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%.1f" fill="%s"/>`, cx-s/2, cy-s/2, s, s, s*0.12, fill)
	case "triangle":
		r := size * 0.55
		var pts []string
		for i := range 3 {
			a := -math.Pi/2 + float64(i)*2*math.Pi/3
			pts = append(pts, fmt.Sprintf("%.1f,%.1f", cx+r*math.Cos(a), cy+r*math.Sin(a)+r*0.15))
		}
		return fmt.Sprintf(`<polygon points="%s" stroke-linejoin="round" stroke-width="%.1f" stroke="%s" fill="%s"/>`, strings.Join(pts, " "), size*0.08, fill, fill)
	case "star":
		var pts []string
		for i := range 10 {
			r := size * 0.52
			if i%2 == 1 {
				r = size * 0.22
			}
			a := -math.Pi/2 + float64(i)*math.Pi/5
			pts = append(pts, fmt.Sprintf("%.1f,%.1f", cx+r*math.Cos(a), cy+r*math.Sin(a)))
		}
		return fmt.Sprintf(`<polygon points="%s" stroke-linejoin="round" stroke-width="%.1f" stroke="%s" fill="%s"/>`, strings.Join(pts, " "), size*0.05, fill, fill)
	case "heart":
		s := size / 100
		return fmt.Sprintf(`<path transform="translate(%.1f %.1f) scale(%.3f)" d="M0 30 C -55 -5 -35 -55 0 -25 C 35 -55 55 -5 0 30 Z" fill="%s"/>`, cx, cy-size*0.02, s*1.15, fill)
	case "moon":
		r := size * 0.45
		return fmt.Sprintf(`<path d="M %.1f %.1f A %.1f %.1f 0 1 0 %.1f %.1f A %.1f %.1f 0 1 1 %.1f %.1f Z" fill="%s"/>`,
			cx+r*0.35, cy-r*0.94, r, r, cx+r*0.35, cy+r*0.94, r*0.78, r*0.78, cx+r*0.35, cy-r*0.94, fill)
	}
	return ""
}

func tile(kind string) string {
	const n = 120.0
	var b bytes.Buffer
	bg := backgrounds[mrand.IntN(len(backgrounds))]
	gid := fmt.Sprintf("g%d", mrand.IntN(1e6))
	fmt.Fprintf(&b, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %.0f %.0f">`, n, n)
	fmt.Fprintf(&b, `<defs><linearGradient id="%s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient></defs>`, gid, bg[0], bg[1])
	fmt.Fprintf(&b, `<rect width="%.0f" height="%.0f" fill="url(#%s)"/>`, n, n, gid)
	// Шум: линии и мелкие фигуры-обманки
	for range 3 + mrand.IntN(3) {
		fmt.Fprintf(&b, `<path d="M%.0f %.0f Q%.0f %.0f %.0f %.0f" stroke="%s" stroke-opacity=".35" stroke-width="%.1f" fill="none" stroke-linecap="round"/>`,
			mrand.Float64()*n, mrand.Float64()*n, mrand.Float64()*n, mrand.Float64()*n, mrand.Float64()*n, mrand.Float64()*n,
			palette[mrand.IntN(len(palette))], 1.5+mrand.Float64()*2.5)
	}
	for range 4 + mrand.IntN(5) {
		fmt.Fprintf(&b, `<circle cx="%.0f" cy="%.0f" r="%.1f" fill="%s" fill-opacity=".3"/>`, mrand.Float64()*n, mrand.Float64()*n, 1.5+mrand.Float64()*3, palette[mrand.IntN(len(palette))])
	}
	size := 52 + mrand.Float64()*22
	cx := n/2 + (mrand.Float64()-0.5)*18
	cy := n/2 + (mrand.Float64()-0.5)*18
	rot := (mrand.Float64() - 0.5) * 70
	fmt.Fprintf(&b, `<g transform="rotate(%.1f %.1f %.1f)">%s</g>`, rot, cx, cy, shape(kind, cx, cy, size, palette[mrand.IntN(len(palette))]))
	b.WriteString(`</svg>`)
	return "data:image/svg+xml;base64," + base64.StdEncoding.EncodeToString(b.Bytes())
}

func newID() string {
	b := make([]byte, 12)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func main() {
	config.Load()
	secret := config.Must("SESSION_SECRET")
	internalKey := config.Must("INTERNAL_KEY")
	usersURL := config.Get("USERS_URL", "http://127.0.0.1:8083")
	st := &store{m: map[string]*challenge{}}
	go st.gc()
	limiter := httpx.NewLimiter(0.5, 8)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", httpx.Health)

	mux.HandleFunc("POST /api/captcha/challenge", func(w http.ResponseWriter, r *http.Request) {
		c, err := session.FromRequest(secret, r)
		if err != nil {
			httpx.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		if !limiter.Allow(c.UID) {
			httpx.Error(w, http.StatusTooManyRequests, "slow down")
			return
		}
		target := kinds[mrand.IntN(len(kinds))]
		correct := 2 + mrand.IntN(3)
		cells := mrand.Perm(9)[:correct]
		slices.Sort(cells)
		tiles := make([]string, 9)
		for i := range 9 {
			k := target
			if !slices.Contains(cells, i) {
				for k == target {
					k = kinds[mrand.IntN(len(kinds))]
				}
			}
			tiles[i] = tile(k)
		}
		id := newID()
		st.mu.Lock()
		st.m[id] = &challenge{uid: c.UID, answer: cells, expires: time.Now().Add(5 * time.Minute)}
		st.mu.Unlock()
		httpx.JSON(w, 200, map[string]any{"id": id, "kind": target, "tiles": tiles})
	})

	mux.HandleFunc("POST /api/captcha/verify", func(w http.ResponseWriter, r *http.Request) {
		c, err := session.FromRequest(secret, r)
		if err != nil {
			httpx.Error(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		var body struct {
			ID    string `json:"id"`
			Picks []int  `json:"picks"`
		}
		if err := httpx.Decode(r, &body, 2<<10); err != nil {
			httpx.Error(w, 400, "bad json")
			return
		}
		st.mu.Lock()
		ch, ok := st.m[body.ID]
		if !ok || ch.uid != c.UID || time.Now().After(ch.expires) {
			st.mu.Unlock()
			httpx.JSON(w, 200, map[string]any{"ok": false, "retry": false})
			return
		}
		picks := slices.Clone(body.Picks)
		slices.Sort(picks)
		picks = slices.Compact(picks)
		if !slices.Equal(picks, ch.answer) {
			ch.attempts++
			retry := ch.attempts < 3
			if !retry {
				delete(st.m, body.ID)
			}
			st.mu.Unlock()
			httpx.JSON(w, 200, map[string]any{"ok": false, "retry": retry})
			return
		}
		delete(st.m, body.ID)
		st.mu.Unlock()

		c.Captcha = true
		tok, err := session.Issue(secret, c, 7*24*time.Hour)
		if err != nil {
			httpx.Error(w, 500, "issue failed")
			return
		}
		// Запоминаем, что человек прошёл капчу (для Telegram-пользователей — надолго)
		req, _ := http.NewRequest("POST", usersURL+"/internal/users/"+c.UID+"/captcha", nil)
		req.Header.Set("X-Internal-Key", internalKey)
		if res, err := httpx.Client.Do(req); err == nil {
			res.Body.Close()
		}
		httpx.JSON(w, 200, map[string]any{"ok": true, "token": tok})
	})

	httpx.Serve("captcha", config.Get("CAPTCHA_ADDR", "127.0.0.1:8082"), mux)
}
