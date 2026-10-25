#!/usr/bin/env bash
# Останавливает все сервисы, туннель и бота.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
for f in "$ROOT"/.run/pids/*.pid; do
  [ -f "$f" ] || continue
  pid=$(cat "$f")
  kill "$pid" 2>/dev/null && echo "  ■ $(basename "$f" .pid)"
  rm -f "$f"
done
pkill -f "nokey@localhost.run" 2>/dev/null && echo "  ■ ssh-туннель"
exit 0
