#!/usr/bin/env bash
# Пересобирает и перезапускает указанные сервисы, не трогая туннель:
#   scripts/restart.sh users bot      (без аргументов — все сервисы)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RUN="$ROOT/.run"
export APP_ROOT="$ROOT"
SVCS=("$@")
[ ${#SVCS[@]} -eq 0 ] && SVCS=(users auth captcha gateway bot)
for s in "${SVCS[@]}"; do
  (cd "$ROOT/services" && go build -o "$RUN/bin/$s" "./cmd/$s")
  if [ -f "$RUN/pids/$s.pid" ]; then kill "$(cat "$RUN/pids/$s.pid")" 2>/dev/null || true; sleep 0.3; fi
  nohup "$RUN/bin/$s" >>"$RUN/logs/$s.log" 2>&1 &
  echo $! >"$RUN/pids/$s.pid"
  echo "  ↻ $s (pid $!)"
done
# caffeinate держит ноутбук бодрым, пока жив gateway — привязываем к новому pid
if [ -f "$RUN/pids/caffeinate.pid" ]; then kill "$(cat "$RUN/pids/caffeinate.pid")" 2>/dev/null || true; fi
nohup caffeinate -ims -w "$(cat "$RUN/pids/gateway.pid")" >/dev/null 2>&1 &
echo $! >"$RUN/pids/caffeinate.pid"
