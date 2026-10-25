package main

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func testBot() *Bot {
	return &Bot{internalKey: "k", log: slog.New(slog.NewTextHandler(io.Discard, nil)), sem: make(chan struct{}, 4)}
}

func TestWebhookRejectsWithoutSecret(t *testing.T) {
	b := testBot()
	for _, secret := range []string{"", "wrong"} {
		req := httptest.NewRequest("POST", hookPath, strings.NewReader(`{"update_id":1}`))
		if secret != "" {
			req.Header.Set("X-Telegram-Bot-Api-Secret-Token", secret)
		}
		rec := httptest.NewRecorder()
		b.webhookHandler().ServeHTTP(rec, req)
		if rec.Code != http.StatusNotFound {
			t.Fatalf("secret %q: got %d, want 404", secret, rec.Code)
		}
	}
}

func TestWebhookAcceptsUpdate(t *testing.T) {
	b := testBot()
	req := httptest.NewRequest("POST", hookPath, strings.NewReader(`{"update_id":7}`))
	req.Header.Set("X-Telegram-Bot-Api-Secret-Token", b.hookSecret())
	rec := httptest.NewRecorder()
	b.webhookHandler().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("got %d, want 200", rec.Code)
	}
}

func TestWebhookBadBody(t *testing.T) {
	b := testBot()
	req := httptest.NewRequest("POST", hookPath, strings.NewReader(`not json`))
	req.Header.Set("X-Telegram-Bot-Api-Secret-Token", b.hookSecret())
	rec := httptest.NewRecorder()
	b.webhookHandler().ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("got %d, want 400", rec.Code)
	}
}

func TestHookSecretStable(t *testing.T) {
	a, b := testBot().hookSecret(), testBot().hookSecret()
	if a != b || len(a) != 32 {
		t.Fatalf("secret must be stable 32 hex chars, got %q and %q", a, b)
	}
}
