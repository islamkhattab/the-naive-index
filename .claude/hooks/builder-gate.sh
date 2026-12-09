#!/usr/bin/env bash
# Andon cord: a builder may not finish while `npm run check` fails or work is uncommitted.
# Wired as a SubagentStop hook. Acts only on the `builder` agent; gives up after 3 blocks per session.
set -uo pipefail

input=$(cat)
read -r agent cwd session active < <(printf '%s' "$input" | python3 -I -c '
import json,sys
d=json.load(sys.stdin)
print(d.get("agent_type") or "-", d.get("cwd") or "-", d.get("session_id") or "-", str(d.get("stop_hook_active", False)).lower())
' 2>/dev/null)

[ "${agent:-}" = "builder" ] || exit 0
[ -d "${cwd:-}" ] || exit 0
root=$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null) || exit 0
[ -f "$root/package.json" ] || exit 0

counter="$(git -C "$root" rev-parse --git-dir)/factory-gate-${session}"
n=$(cat "$counter" 2>/dev/null || echo 0)
if [ "$n" -ge 3 ]; then
  rm -f "$counter"
  exit 0   # cap reached: let it stop; the evaluator will catch what is left
fi

reasons=()
if ! (cd "$root" && npm run --silent check >/tmp/factory-gate-$$.log 2>&1); then
  reasons+=("npm run check fails: $(tail -n 15 /tmp/factory-gate-$$.log | tr '\n' ' ' | cut -c1-900)")
fi
rm -f /tmp/factory-gate-$$.log
if [ -n "$(git -C "$root" status --porcelain)" ]; then
  reasons+=("uncommitted changes: commit your work on the stream branch")
fi

if [ ${#reasons[@]} -eq 0 ]; then
  rm -f "$counter"
  exit 0
fi

echo $((n + 1)) > "$counter"
python3 -I -c 'import json,sys; print(json.dumps({"decision":"block","reason":"Builder gate (attempt %s/3): %s" % (sys.argv[1], " | ".join(sys.argv[2:]))}))' "$((n + 1))" "${reasons[@]}"
exit 0
