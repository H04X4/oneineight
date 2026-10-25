// devtoken — выпускает тестовую гостевую сессию для локальной проверки (не для продакшна).
package main

import (
	"flag"
	"fmt"
	"time"

	"oneineight/internal/config"
	"oneineight/internal/session"
)

func main() {
	admin := flag.Bool("admin", false, "выдать права администратора (только для локальной проверки)")
	flag.Parse()
	config.Load()
	tok, err := session.Issue(config.Must("SESSION_SECRET"), session.Claims{UID: "guestdevtest", Captcha: true, Admin: *admin}, time.Hour)
	if err != nil {
		panic(err)
	}
	fmt.Println(tok)
}
