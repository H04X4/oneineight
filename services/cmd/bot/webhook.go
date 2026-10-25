package main

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"

	"oneineight/internal/httpx"
)

// ——— вебхук ———
// В облаке бесплатный сервер засыпает без запросов. Long polling его не разбудит,
// а входящий запрос от Telegram — разбудит, поэтому там бот работает через вебхук.

const hookPath = "/tg/hook"

// hookSecret — секрет вебхука: Telegram присылает его в заголовке, чужие запросы отбрасываем.
func (b *Bot) hookSecret() string {
	h := sha256.Sum256([]byte("webhook:" + b.internalKey))
	return hex.EncodeToString(h[:16])
}

func (b *Bot) webhookHandler() http.Handler {
	secret := []byte(b.hookSecret())
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", httpx.Health)
	mux.HandleFunc("POST "+hookPath, func(w http.ResponseWriter, r *http.Request) {
		got := []byte(r.Header.Get("X-Telegram-Bot-Api-Secret-Token"))
		if subtle.ConstantTimeCompare(got, secret) != 1 {
			http.NotFound(w, r)
			return
		}
		var u Update
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&u); err != nil {
			http.Error(w, "bad update", http.StatusBadRequest)
			return
		}
		// отвечаем сразу, обработка идёт в своей горутине
		b.dispatch(u)
		w.WriteHeader(http.StatusOK)
	})
	return mux
}

// serveWebhook принимает обновления, пока процесс не остановят.
func (b *Bot) serveWebhook(ctx context.Context, addr string) {
	go b.registerWebhook(ctx)
	httpx.Serve("bot", addr, b.webhookHandler())
}

// registerWebhook говорит Telegram, куда слать обновления, и обновляет кнопку меню.
func (b *Bot) registerWebhook(ctx context.Context) {
	b.mu.Lock()
	base := b.publicURL
	b.mu.Unlock()
	if base == "" {
		b.log.Error("PUBLIC_URL is empty — webhook not registered")
		return
	}
	err := b.callRetry(ctx, "setWebhook", map[string]any{
		"url":             base + hookPath,
		"secret_token":    b.hookSecret(),
		"allowed_updates": []string{"message", "callback_query", "chat_member"},
		"max_connections": 40,
	})
	if err != nil {
		b.log.Error("setWebhook", "err", err)
		return
	}
	b.log.Info("webhook registered", "url", base+hookPath)
	b.setChatMenu(ctx, 0, "en")
}
