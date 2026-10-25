// gateway — единственная публичная точка входа.
// Раздаёт собранный фронтенд и проксирует /api/* во внутренние сервисы.
package main

import (
	"encoding/json"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"

	"oneineight/internal/config"
	"oneineight/internal/httpx"
)

func proxy(target string) *httputil.ReverseProxy {
	u, _ := url.Parse(target)
	p := httputil.NewSingleHostReverseProxy(u)
	p.ErrorHandler = func(w http.ResponseWriter, _ *http.Request, _ error) {
		httpx.Error(w, http.StatusBadGateway, "service unavailable")
	}
	return p
}

func security(next http.Handler) http.Handler {
	csp := strings.Join([]string{
		"default-src 'self'",
		"script-src 'self' https://telegram.org",
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' data: https:",
		"connect-src 'self'",
		"font-src 'self' data:",
		// Telegram Web открывает мини-приложения во фрейме
		"frame-ancestors 'self' https://web.telegram.org https://*.telegram.org",
		"base-uri 'self'",
		"form-action 'self'",
	}, "; ")
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", csp)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
		h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		h.Set("Strict-Transport-Security", "max-age=31536000")
		next.ServeHTTP(w, r)
	})
}

// spa раздаёт статику и отдаёт index.html для всех неизвестных путей.
func spa(dir string) http.Handler {
	fs := http.FileServer(http.Dir(dir))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := path.Clean("/" + r.URL.Path)
		full := filepath.Join(dir, filepath.FromSlash(p))
		if st, err := os.Stat(full); err != nil || st.IsDir() {
			w.Header().Set("Cache-Control", "no-cache")
			http.ServeFile(w, r, filepath.Join(dir, "index.html"))
			return
		}
		if strings.HasPrefix(p, "/assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "no-cache")
		}
		fs.ServeHTTP(w, r)
	})
}

func main() {
	config.Load()
	root := config.Root()
	dist := config.Get("WEB_DIST", filepath.Join(root, "web", "dist"))
	services := map[string]string{
		"auth":    config.Get("AUTH_URL", "http://127.0.0.1:8081"),
		"captcha": config.Get("CAPTCHA_URL", "http://127.0.0.1:8082"),
		"users":   config.Get("USERS_URL", "http://127.0.0.1:8083"),
	}
	limiter := httpx.NewLimiter(8, 40)

	mux := http.NewServeMux()
	for name, target := range services {
		p := proxy(target)
		mux.Handle("/api/"+name+"/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !limiter.Allow(httpx.ClientIP(r)) {
				httpx.Error(w, http.StatusTooManyRequests, "slow down")
				return
			}
			r.Header.Set("X-Forwarded-For", httpx.ClientIP(r))
			p.ServeHTTP(w, r)
		}))
	}

	// Сводное здоровье всех сервисов
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		out := map[string]string{"gateway": "ok"}
		c := &http.Client{Timeout: 2 * time.Second}
		for name, target := range services {
			res, err := c.Get(target + "/healthz")
			if err != nil || res.StatusCode != 200 {
				out[name] = "down"
			} else {
				out[name] = "ok"
				res.Body.Close()
			}
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(out)
	})

	// PNG-отчёты о жизни для пересылки в Telegram
	shareDir := config.Get("SHARE_DIR", filepath.Join(root, ".run", "data", "share"))
	mux.Handle("GET /share/", http.StripPrefix("/share/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := path.Base(r.URL.Path)
		if !strings.HasSuffix(name, ".png") || strings.Contains(name, "..") {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "public, max-age=86400")
		http.ServeFile(w, r, filepath.Join(shareDir, name))
	})))

	// Вебхук Telegram — только когда бот работает в режиме вебхука (в облаке)
	if bot := config.Get("BOT_URL", ""); bot != "" {
		mux.Handle("POST /tg/", proxy(bot))
	}

	mux.Handle("/", spa(dist))
	httpx.Serve("gateway", config.Get("GATEWAY_ADDR", "127.0.0.1:8080"), security(mux))
}
