#!/usr/bin/env bash
# Builds the server module (names.js + roads.js + traffic.js + peds.js + index.js: Nakama loads one file), copies it to the Nakama box and
# restarts Nakama so it loads it.
# Usage: server/nakama/deploy.sh <ssh-host>   (the box set up as in server/nakama/README.md)
set -euo pipefail
HOST="${1:?usage: deploy.sh <ssh-host>}"
DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="$(mktemp)"; cat "$DIR/names.js" "$DIR/roads.js" "$DIR/traffic.js" "$DIR/peds.js" "$DIR/index.js" > "$OUT"; node --check "$OUT" 2>/dev/null || { cp "$OUT" "$OUT.js"; node --check "$OUT.js"; }
scp -q "$OUT" "$HOST:nakama/data/modules/index.js.new"; rm -f "$OUT" "$OUT.js"
ssh "$HOST" 'set -e; cd ~/nakama; mv data/modules/index.js.new data/modules/index.js; chmod 600 data/modules/index.js
  screen -S pw-nakama -X quit 2>/dev/null || true; for i in $(seq 1 20); do screen -ls | grep -q "\.pw-nakama\b" || break; sleep 0.5; done
  ./start.sh; sleep 5
  if grep -q "\"msg\":\"Startup done\"" <(tail -n 40 logs/nakama.log); then echo "Nakama restarted with the new module."; else tail -n 15 logs/nakama.log; exit 1; fi'
