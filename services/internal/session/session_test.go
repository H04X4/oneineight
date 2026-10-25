package session

import (
	"testing"
	"time"
)

func TestIssueParse(t *testing.T) {
	tok, _ := Issue("s", Claims{UID: "u1", Captcha: true}, time.Minute)
	c, err := Parse("s", tok)
	if err != nil || c.UID != "u1" || !c.Captcha {
		t.Fatalf("round trip failed: %v %+v", err, c)
	}
	if _, err := Parse("other", tok); err == nil {
		t.Fatal("wrong secret accepted")
	}
	old, _ := Issue("s", Claims{UID: "u1"}, -time.Minute)
	if _, err := Parse("s", old); err == nil {
		t.Fatal("expired token accepted")
	}
}
