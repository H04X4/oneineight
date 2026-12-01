# 1 из 8 миллиардов

**Telegram Mini App, в котором можно прожить одну случайную жизнь — от первого слова до последнего дня.**

Страна, семья и стартовые условия выпадают по реальной статистике рождений (ООН, 2024). Дальше — ваши решения: учёба, работа, любовь, переезды, здоровье. В 5, 15, 30, 50 и 70 лет время останавливается и задаёт вопрос. Рядом проживают ещё четверо, рождённые в ту же секунду.

[![Telegram Mini App](https://img.shields.io/badge/Telegram-Mini%20App-26A5E4?logo=telegram&logoColor=white)](#)
[![Go](https://img.shields.io/badge/Go-microservices-00ADD8?logo=go&logoColor=white)](#стек)
[![React](https://img.shields.io/badge/React%2019-Vite-61DAFB?logo=react&logoColor=black)](#стек)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)](#деплой)

## Что внутри

| | |
|---|---|
| **Одна жизнь** | рождение → детство → школа → работа → семья → старость |
| **Реальная статистика** | страна по числу рождений, продолжительность жизни по таблицам смертности |
| **Решения** | 5 контрольных точек, где время останавливается |
| **Окружение** | четверо «рождённых в ту же секунду» — их жизни идут параллельно |
| **15 языков** | ru, en, de, fr, es, it, pt, tr, id, vi, th, ko, ja, zh-Hans, zh-Hant |
| **Шаринг** | карточка жизни для сторис и чатов |
| **Админка** | статистика, воронка, управление пользователями |

## Стек

```text
web/            React 19 + Vite + TypeScript, Telegram WebApp SDK, d3-geo
services/       Go 1.25, пять процессов:
  gateway         единая точка входа, сессии, rate limit
  auth            проверка Telegram initData (HMAC)
  captcha         защита от ботов
  users           жизни, решения, статистика, админка
  bot             Telegram-бот: /start, язык, вебхук, меню
deploy/         entrypoint для одного контейнера
render.yaml     Blueprint для Render (Docker)
```

## Локальный запуск

Нужны Go 1.25+, Node 20+, PostgreSQL и токен бота от [@BotFather](https://t.me/BotFather).

```bash
cp .env.example .env         # BOT_TOKEN, DATABASE_URL, SESSION_SECRET, INTERNAL_KEY
scripts/start.sh             # сборка + запуск + публичный туннель
scripts/status.sh            # что запущено
scripts/stop.sh              # остановить
```

`start.sh` собирает фронтенд и сервисы, поднимает gateway на `:8080`, открывает
туннель и регистрирует вебхук бота. Для локальной разработки без туннеля
запускайте сервисы по отдельности и проксируйте `web/` через `vite dev`.

## Переменные окружения

| Переменная | Обязательна | Смысл |
|---|---|---|
| `BOT_TOKEN` | да | токен Telegram-бота |
| `DATABASE_URL` | да | PostgreSQL, например Neon |
| `SESSION_SECRET` | да | подпись сессий |
| `INTERNAL_KEY` | да | токен между сервисами |
| `ADMIN_ID` | нет | Telegram ID главного админа |
| `CHANNEL` | нет | канал для публикаций |
| `DB_TIMEZONE` | нет | часовой пояс статистики |

## Деплой

Бесплатный вариант — Render (Docker) + Neon (Postgres). Пошагово:
[DEPLOY.md](DEPLOY.md). `render.yaml` уже описывает сервис, секреты Render
спросит при создании Blueprint и в репозиторий они не попадают.

## Как это устроено

- `auth` проверяет подпись `initData` от Telegram — без неё войти нельзя.
- `users` хранит жизнь, решения и события; статистика считается SQL-запросами.
- `gateway` — единственный публичный процесс, остальные слушают localhost.
- Фронтенд — один React-бандл, локали лежат в `web/src/locales/`.
- Данные о населении и странах — `web/src/data/`, генерируются скриптом
  `scripts/gen-land-dots.mjs`.

## Использование

Код открыт для изучения и переиспользования. Название, тексты, сценарии и
оформление игры принадлежат автору. Токены, строки подключения и ID
пользователей в репозиторий не входят.
