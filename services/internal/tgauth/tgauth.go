// Package tgauth проверяет initData из Telegram Mini Apps.
// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
package tgauth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"
)

type User struct {
	ID           int64  `json:"id"`
	FirstName    string `json:"first_name"`
	LastName     string `json:"last_name"`
	Username     string `json:"username"`
	LanguageCode string `json:"language_code"`
	PhotoURL     string `json:"photo_url"`
}

var ErrBad = errors.New("bad init data")

// Validate проверяет подпись initData токеном бота и возвращает пользователя.
func Validate(initData, botToken string, maxAge time.Duration) (User, error) {
	var u User
	vals, err := url.ParseQuery(initData)
	if err != nil {
		return u, ErrBad
	}
	hash := vals.Get("hash")
	if hash == "" {
		return u, ErrBad
	}
	keys := make([]string, 0, len(vals))
	for k := range vals {
		if k != "hash" {
			keys = append(keys, k)
		}
	}
	sort.Strings(keys)
	lines := make([]string, len(keys))
	for i, k := range keys {
		lines[i] = k + "=" + vals.Get(k)
	}
	check := strings.Join(lines, "\n")

	secret := hmac.New(sha256.New, []byte("WebAppData"))
	secret.Write([]byte(botToken))
	m := hmac.New(sha256.New, secret.Sum(nil))
	m.Write([]byte(check))
	want := hex.EncodeToString(m.Sum(nil))
	if !hmac.Equal([]byte(want), []byte(hash)) {
		return u, ErrBad
	}
	ts, _ := strconv.ParseInt(vals.Get("auth_date"), 10, 64)
	if maxAge > 0 && time.Since(time.Unix(ts, 0)) > maxAge {
		return u, ErrBad
	}
	if err := json.Unmarshal([]byte(vals.Get("user")), &u); err != nil || u.ID == 0 {
		return u, ErrBad
	}
	return u, nil
}
