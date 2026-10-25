#!/usr/bin/env bash
# Запуск всех микросервисов в одном контейнере.
# Наружу смотрит только gateway; если любой сервис падает — выходим,
# и платформа перезапускает контейнер целиком.
set -uo pipefail

export APP_ROOT=/app
# Render сам сообщает внешний адрес сервиса
export PUBLIC_URL="${PUBLIC_URL:-${RENDER_EXTERNAL_URL:-}}"
export GATEWAY_ADDR="0.0.0.0:${PORT:-10000}"
export BOT_MODE="${BOT_MODE:-webhook}"
export BOT_ADDR="127.0.0.1:8084"
export BOT_URL="http://127.0.0.1:8084"

mkdir -p /app/.run/data/share
cd /app

for svc in users auth captcha bot gateway; do
  "/app/bin/$svc" &
done

# Остановка контейнера — аккуратно гасим все сервисы
trap 'kill -TERM $(jobs -p) 2>/dev/null; wait; exit 0' TERM INT

wait -n
code=$?
echo "service exited with code $code — stopping container" >&2
kill -TERM $(jobs -p) 2>/dev/null
wait
exit 1
