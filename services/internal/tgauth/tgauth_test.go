package tgauth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/url"
	"sort"
	"strings"
	"testing"
	"time"
)

func sign(token string, vals url.Values) string {
	keys := make([]string, 0, len(vals))
	for k := range vals {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	var lines []string
	for _, k := range keys {
		lines = append(lines, k+"="+vals.Get(k))
	}
	s := hmac.New(sha256.New, []byte("WebAppData"))
	s.Write([]byte(token))
	m := hmac.New(sha256.New, s.Sum(nil))
	m.Write([]byte(strings.Join(lines, "\n")))
	return hex.EncodeToString(m.Sum(nil))
}

func TestValidate(t *testing.T) {
	const token = "123:abc"
	v := url.Values{}
	v.Set("auth_date", fmt.Sprint(time.Now().Unix()))
	v.Set("user", `{"id":42,"first_name":"Ann","language_code":"ru"}`)
	v.Set("hash", sign(token, v))
	u, err := Validate(v.Encode(), token, time.Hour)
	if err != nil || u.ID != 42 || u.LanguageCode != "ru" {
		t.Fatalf("valid data rejected: %v %+v", err, u)
	}
	if _, err := Validate(v.Encode(), "999:other", time.Hour); err == nil {
		t.Fatal("wrong bot token accepted")
	}
	v.Set("user", `{"id":43,"first_name":"Eve"}`)
	if _, err := Validate(v.Encode(), token, time.Hour); err == nil {
		t.Fatal("tampered data accepted")
	}
}
