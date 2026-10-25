// Package session выпускает и проверяет подписанные HMAC токены сессии.
// Формат: base64url(json) + "." + base64url(hmac-sha256).
package session

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"
)

type Claims struct {
	UID      string `json:"uid"`
	Name     string `json:"name,omitempty"`
	Telegram bool   `json:"tg,omitempty"`
	Captcha  bool   `json:"cap,omitempty"`
	Lang     string `json:"lang,omitempty"`
	Admin    bool   `json:"adm,omitempty"`
	Exp      int64  `json:"exp"`
}

var b64 = base64.RawURLEncoding

func sign(secret, payload []byte) []byte {
	m := hmac.New(sha256.New, secret)
	m.Write(payload)
	return m.Sum(nil)
}

// Issue подписывает claims; срок жизни — ttl.
func Issue(secret string, c Claims, ttl time.Duration) (string, error) {
	c.Exp = time.Now().Add(ttl).Unix()
	body, err := json.Marshal(c)
	if err != nil {
		return "", err
	}
	return b64.EncodeToString(body) + "." + b64.EncodeToString(sign([]byte(secret), body)), nil
}

var ErrInvalid = errors.New("invalid session")

// Parse проверяет подпись и срок действия.
func Parse(secret, token string) (Claims, error) {
	var c Claims
	p, s, ok := strings.Cut(token, ".")
	if !ok {
		return c, ErrInvalid
	}
	body, err := b64.DecodeString(p)
	if err != nil {
		return c, ErrInvalid
	}
	sig, err := b64.DecodeString(s)
	if err != nil || !hmac.Equal(sig, sign([]byte(secret), body)) {
		return c, ErrInvalid
	}
	if err := json.Unmarshal(body, &c); err != nil {
		return c, ErrInvalid
	}
	if time.Now().Unix() > c.Exp {
		return c, ErrInvalid
	}
	return c, nil
}

// FromRequest достаёт токен из заголовка Authorization: Bearer.
func FromRequest(secret string, r *http.Request) (Claims, error) {
	h := r.Header.Get("Authorization")
	tok, ok := strings.CutPrefix(h, "Bearer ")
	if !ok {
		return Claims{}, ErrInvalid
	}
	return Parse(secret, tok)
}
