// Package config читает настройки из окружения и файла .env в корне проекта.
package config

import (
	"bufio"
	"os"
	"path/filepath"
	"strings"
)

// Load подхватывает .env (если есть), не перезаписывая уже заданные переменные.
func Load() {
	for _, p := range []string{".env", "../.env", "../../.env"} {
		f, err := os.Open(p)
		if err != nil {
			continue
		}
		sc := bufio.NewScanner(f)
		for sc.Scan() {
			line := strings.TrimSpace(sc.Text())
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			k, v, ok := strings.Cut(line, "=")
			if !ok {
				continue
			}
			k = strings.TrimSpace(k)
			v = strings.Trim(strings.TrimSpace(v), `"'`)
			if _, set := os.LookupEnv(k); !set {
				os.Setenv(k, v)
			}
		}
		f.Close()
		return
	}
}

// Get возвращает переменную окружения или значение по умолчанию.
func Get(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

// Must возвращает обязательную переменную или завершает процесс.
func Must(key string) string {
	v := os.Getenv(key)
	if v == "" {
		panic("missing required env " + key)
	}
	return v
}

// Root — корень проекта (папка, где лежит .env).
func Root() string {
	if r := os.Getenv("APP_ROOT"); r != "" {
		return r
	}
	wd, _ := os.Getwd()
	for d := wd; d != "/" && d != "."; d = filepath.Dir(d) {
		if _, err := os.Stat(filepath.Join(d, ".env")); err == nil {
			return d
		}
	}
	return wd
}
