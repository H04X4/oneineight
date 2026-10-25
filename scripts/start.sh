#!/usr/bin/env bash
# Собирает и запускает все сервисы, открывает публичный туннель Cloudflare.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RUN="$ROOT/.run"
mkdir -p "$RUN/bin" "$RUN/logs" "$RUN/pids" "$RUN/data"
cd "$ROOT"

"$ROOT/scripts/stop.sh" >/dev/null 2>&1 || true

echo "▸ Сборка фронтенда"
(cd web && npm run build --silent >/dev/null)

echo "▸ Сборка Go-сервисов"
(cd services && for s in gateway auth captcha users bot; do go build -o "$RUN/bin/$s" "./cmd/$s"; done)

export APP_ROOT="$ROOT"
start() {
  local name=$1
  nohup "$RUN/bin/$name" >>"$RUN/logs/$name.log" 2>&1 &
  echo $! >"$RUN/pids/$name.pid"
  echo "  ✓ $name (pid $!)"
}

echo "▸ Запуск сервисов"
start users
start auth
start captcha
start gateway

for i in $(seq 1 30); do
  curl -sf http://127.0.0.1:8080/healthz >/dev/null && break
  sleep 0.3
done

echo "▸ Публичный туннель (localhost.run, без страницы-предупреждения)"
rm -f "$RUN/public_url"
nohup "$ROOT/scripts/tunnel.sh" >/dev/null 2>&1 &
echo $! >"$RUN/pids/tunnel.pid"
URL=""
for i in $(seq 1 60); do
  [ -s "$RUN/public_url" ] && URL=$(cat "$RUN/public_url") && break
  sleep 1
done
if [ -z "$URL" ]; then
  echo "✗ Туннель не поднялся, см. $RUN/logs/tunnel.log"
  exit 1
fi

echo "▸ Бот"
start bot

# Не даём ноутбуку уснуть, пока работает шлюз
nohup caffeinate -ims -w "$(cat "$RUN/pids/gateway.pid")" >/dev/null 2>&1 &
echo $! >"$RUN/pids/caffeinate.pid"

echo
echo "Готово: $URL"
