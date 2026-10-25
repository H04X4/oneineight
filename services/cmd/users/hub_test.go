package main

import "testing"

func TestHubRecent(t *testing.T) {
	h := &hub{subs: map[chan Event]struct{}{}}
	for i := 1; i <= 30; i++ {
		h.publish(Event{ID: int64(i), Kind: "birth"})
	}
	h.publish(Event{ID: 99, Kind: "captcha"}) // не для ленты
	got := h.snapshot()
	if len(got) != recentMax {
		t.Fatalf("len = %d, want %d", len(got), recentMax)
	}
	if got[0].ID != 30 || got[recentMax-1].ID != 7 {
		t.Fatalf("order: first %d last %d, want 30 and 7", got[0].ID, got[recentMax-1].ID)
	}
	got[0].ID = -1
	if h.snapshot()[0].ID != 30 {
		t.Fatal("snapshot must be a copy")
	}
}

func TestHubDeliversToSubscribers(t *testing.T) {
	h := &hub{subs: map[chan Event]struct{}{}}
	ch := h.sub()
	h.publish(Event{ID: 1, Kind: "visit"})
	if e := <-ch; e.ID != 1 {
		t.Fatalf("got %d", e.ID)
	}
	h.unsub(ch)
	if len(h.snapshot()) != 1 {
		t.Fatal("visit must stay in recent")
	}
}

func TestIsAdminFromEnvSkipsDB(t *testing.T) {
	s := &server{} // без базы: главный админ определяется по ADMIN_ID
	if !s.isAdmin(t.Context(), "tg1107170408", "1107170408") {
		t.Fatal("ADMIN_ID must be admin")
	}
}
