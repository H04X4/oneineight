#!/usr/bin/env bash
# Публичный HTTPS-туннель через localhost.run (SSH, без страницы-предупреждения).
# Переподключается сам; актуальный адрес пишет в .run/public_url — бот его подхватывает.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG="$ROOT/.run/logs/tunnel.log"
PORT="${GATEWAY_PORT:-8080}"
while true; do
  ssh -o StrictHostKeyChecking=accept-new -o ServerAliveInterval=20 -o ServerAliveCountMax=3 \
      -o ExitOnForwardFailure=yes -o ConnectTimeout=15 \
      -R "80:127.0.0.1:$PORT" nokey@localhost.run -- --output json 2>&1 |
    while IFS= read -r line; do
      echo "$(date '+%F %T') $line" >>"$LOG"
      url=$(printf '%s' "$line" | grep -Eo 'https://[a-z0-9-]+\.lhr\.life' | head -1)
      [ -n "$url" ] && printf '%s\n' "$url" >"$ROOT/.run/public_url"
    done
  echo "$(date '+%F %T') tunnel closed, reconnecting" >>"$LOG"
  sleep 3
done
