// Package db — подключение к PostgreSQL и миграции схемы.
package db

import (
	"context"
	"net/url"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

const schema = `
create table if not exists users (
  id          text primary key,
  name        text not null default '',
  telegram_id bigint,
  chat_id     bigint,
  tg_lang     text not null default '',
  lang        text not null default '',
  currency    text not null default '',
  minutes     int  not null default 0,
  my_country  text not null default '',
  onboarded   boolean not null default false,
  captcha_at  timestamptz,
  bot_started boolean not null default false,
  first_seen  timestamptz not null default now(),
  last_seen   timestamptz not null default now()
);
create index if not exists users_last_seen on users(last_seen desc);
alter table users add column if not exists photo_url text not null default '';
-- права админа выдаются прямо в базе: update users set is_admin = true where telegram_id = …
alter table users add column if not exists is_admin boolean not null default false;

create table if not exists lives (
  id          text primary key,
  user_id     text not null references users(id) on delete cascade,
  name        text not null default '',
  country     text not null,
  residence   text not null default '',
  sex         text not null default '',
  birth_year  int  not null default 0,
  death_year  int,
  age         int,
  cause       text not null default '',
  expectancy  real not null default 0,
  edu         text not null default '',
  kids        int  not null default 0,
  born_at     timestamptz not null default now(),
  died_at     timestamptz
);
create index if not exists lives_user on lives(user_id);
create index if not exists lives_born on lives(born_at desc);

create table if not exists events (
  id         bigserial primary key,
  kind       text not null,
  user_id    text,
  country    text not null default '',
  payload    jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists events_created on events(created_at desc);

alter table lives add column if not exists city int not null default -1;
alter table lives add column if not exists cur_age int not null default 0;
alter table lives add column if not exists partner_life text;
alter table lives add column if not exists updated_at timestamptz not null default now();

create table if not exists bonds (
  id         bigserial primary key,
  kind       text not null,
  a_user     text not null,
  a_life     text not null,
  b_user     text not null,
  b_life     text not null,
  country    text not null default '',
  city       int  not null default -1,
  seen_by_b  boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists bonds_b on bonds(b_user, seen_by_b);
create index if not exists events_kind on events(kind, created_at desc);
`

// Open подключается к базе и применяет схему.
func Open(ctx context.Context, url string) (*pgxpool.Pool, error) {
	cfg, err := pgxpool.ParseConfig(stripChannelBinding(url))
	if err != nil {
		return nil, err
	}
	cfg.MaxConns = 16
	// «Сегодня» в статистике считается по часовому поясу сессии; облачная база живёт в UTC
	if tz := os.Getenv("DB_TIMEZONE"); tz != "" {
		cfg.ConnConfig.RuntimeParams["timezone"] = tz
	}
	cfg.MaxConnIdleTime = 5 * time.Minute
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(ctx); err != nil {
		return nil, err
	}
	if _, err := pool.Exec(ctx, schema); err != nil {
		return nil, err
	}
	return pool, nil
}

// stripChannelBinding убирает channel_binding из адреса: Neon добавляет его по умолчанию,
// а pgx 5.7 отправил бы его серверу как неизвестный параметр. Шифрование задаёт sslmode.
func stripChannelBinding(raw string) string {
	u, err := url.Parse(raw)
	if err != nil || u.RawQuery == "" {
		return raw
	}
	q := u.Query()
	if !q.Has("channel_binding") {
		return raw
	}
	q.Del("channel_binding")
	u.RawQuery = q.Encode()
	return u.String()
}
