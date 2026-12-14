#!/bin/bash
# Full checks in the background, delayed and debounced (docs/WORKFLOW.md § Before "done").
# Usage (Claude, with run_in_background): bash <repo>/tools/repo/heavy_checks.sh <log dir outside the repo> [delay s]
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOG="${1:?log dir (outside the project) is required}"; DELAY="${2:-180}"
mkdir -p "$LOG" || exit 2
case "$(cd "$LOG" && pwd)/" in "$ROOT"/*) echo "the log dir must be outside the project"; exit 2;; esac
TOKEN="$$-$(date +%s)"; echo "$TOKEN" > "$LOG/heavy.token"
sleep "$DELAY"
[ "$(cat "$LOG/heavy.token")" = "$TOKEN" ] || { echo "superseded by a newer run"; exit 0; }
LOCK="$LOG/heavy.lock"                       # one run at a time
while ! mkdir "$LOCK" 2>/dev/null; do
  kill -0 "$(cat "$LOCK/pid" 2>/dev/null)" 2>/dev/null || { rm -rf "$LOCK"; continue; }
  sleep 5
done
echo $$ > "$LOCK/pid"; trap 'rm -rf "$LOCK"' EXIT
[ "$(cat "$LOG/heavy.token")" = "$TOKEN" ] || { echo "superseded by a newer run"; exit 0; }
cd "$ROOT" || exit 2
fail=0
step() { local n="$1"; shift; "$@" > "$LOG/$n.log" 2>&1; local rc=$?; echo "$n $rc"; [ $rc -ne 0 ] && fail=1; return 0; }
step check npm run check            # format + lint + typecheck + tests with coverage gates
step build npm run build
echo "--- tails"; for f in check build; do tail -3 "$LOG/$f.log"; done
exit $fail
