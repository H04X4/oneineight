// Package tgapi — минимальный клиент Telegram Bot API для сервисов (не для long polling).
package tgapi

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

type Client struct {
	Token string
	HTTP  *http.Client
}

func New(token string) *Client {
	return &Client{Token: token, HTTP: &http.Client{Timeout: 15 * time.Second}}
}

// Call вызывает метод Bot API и раскладывает result в out (если out != nil).
func (c *Client) Call(ctx context.Context, method string, params any, out any) error {
	body, _ := json.Marshal(params)
	req, _ := http.NewRequestWithContext(ctx, "POST", "https://api.telegram.org/bot"+c.Token+"/"+method, bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	res, err := c.HTTP.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	var r struct {
		OK          bool            `json:"ok"`
		Result      json.RawMessage `json:"result"`
		Description string          `json:"description"`
	}
	if err := json.NewDecoder(res.Body).Decode(&r); err != nil {
		return err
	}
	if !r.OK {
		return fmt.Errorf("%s: %s", method, r.Description)
	}
	if out != nil {
		return json.Unmarshal(r.Result, out)
	}
	return nil
}

// IsMember проверяет, состоит ли пользователь в канале или группе.
func (c *Client) IsMember(ctx context.Context, chat string, userID int64) (bool, error) {
	var m struct {
		Status   string `json:"status"`
		IsMember bool   `json:"is_member"`
	}
	if err := c.Call(ctx, "getChatMember", map[string]any{"chat_id": chat, "user_id": userID}, &m); err != nil {
		return false, err
	}
	switch m.Status {
	case "creator", "administrator", "member":
		return true, nil
	case "restricted":
		return m.IsMember, nil
	}
	return false, nil
}

// MemberCount — число подписчиков канала.
func (c *Client) MemberCount(ctx context.Context, chat string) (int, error) {
	var n int
	err := c.Call(ctx, "getChatMemberCount", map[string]any{"chat_id": chat}, &n)
	return n, err
}
