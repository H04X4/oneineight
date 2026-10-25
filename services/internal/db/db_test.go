package db

import "testing"

func TestStripChannelBinding(t *testing.T) {
	cases := map[string]string{
		"postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require": "postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/neondb?sslmode=require",
		"postgres://u@127.0.0.1:5432/oneineight?sslmode=disable":                                          "postgres://u@127.0.0.1:5432/oneineight?sslmode=disable",
		"postgres://u@host/db": "postgres://u@host/db",
	}
	for in, want := range cases {
		if got := stripChannelBinding(in); got != want {
			t.Errorf("stripChannelBinding(%q) = %q, want %q", in, got, want)
		}
	}
}
