# Деплой в облако (бесплатно)

Сервер — **Render** (один веб-сервис, внутри все микросервисы), база — **Neon** (PostgreSQL).
Код Render берёт из репозитория на **GitHub**.

## 1. GitHub
Войти в GitHub CLI на ноутбуке и выложить код в приватный репозиторий:

```bash
gh auth login -h github.com -w
gh repo create oneineight --private --source . --push
```

## 2. Neon — база данных
1. https://neon.tech → Sign up (можно через GitHub).
2. Create project: имя `oneineight`, регион **AWS Europe Central 1 (Frankfurt)**.
3. Кнопка **Connect** → выключить **Connection pooling** → скопировать строку
   `postgresql://…neon.tech/neondb?sslmode=require…`. Это пароль от базы — никому не отправлять.

## 3. Render — сервер
1. https://render.com → Sign up **через GitHub**, дать доступ к репозиторию `oneineight`.
2. **New → Blueprint** → выбрать `oneineight`. Render прочитает `render.yaml`.
3. Заполнить два поля:
   - `BOT_TOKEN` — токен бота от @BotFather;
   - `DATABASE_URL` — строка из Neon.
4. **Apply**. Сборка 5–10 минут, потом адрес вида `https://oneineight.onrender.com`.

Бот сам зарегистрирует вебхук и обновит кнопку меню на новый адрес.

## 4. Переключение с ноутбука
Когда сервис стал **Live**, остановить локальный запуск, иначе два бота будут мешать друг другу:

```bash
scripts/stop.sh
```

## Что важно знать
- Бесплатный сервер засыпает через 15 минут без посетителей; первый вход после сна — 30–60 секунд.
  Сообщение боту тоже будит сервер.
- Render даёт 750 бесплатных часов в месяц — одному сервису хватает на весь месяц.
- Обновить игру: `git push` — Render пересоберёт и выкатит сам.
- Локально проект по-прежнему запускается `scripts/start.sh` (бот через long polling, туннель).

## Выдать админку через базу
Главный админ задан в `ADMIN_ID` (render.yaml) — его через базу не снять.
Остальных добавляют SQL-командой: в облаке — **Neon → SQL Editor**, локально — `psql -h 127.0.0.1 -d oneineight`.

```sql
-- выдать (Telegram ID человека; сработает, даже если он ещё не заходил)
insert into users(id, telegram_id, is_admin) values ('tg123456789', 123456789, true)
on conflict (id) do update set is_admin = true;

-- снять — доступ к статистике пропадает сразу
update users set is_admin = false where telegram_id = 123456789;

-- кто сейчас админ
select telegram_id, name from users where is_admin;
```
Вкладка «Админ» появится у человека, когда он заново откроет мини-приложение.
