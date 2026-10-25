#!/usr/bin/env bash
# Показывает состояние сервисов и публичный адрес.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
for f in "$ROOT"/.run/pids/*.pid; do
  [ -f "$f" ] || continue
  name=$(basename "$f" .pid); pid=$(cat "$f")
  if kill -0 "$pid" 2>/dev/null; then echo "  ● $name"; else echo "  ○ $name (не работает)"; fi
done
echo; curl -s http://127.0.0.1:8080/healthz; echo
[ -f "$ROOT/.run/public_url" ] && echo "Адрес: $(cat "$ROOT/.run/public_url")"
