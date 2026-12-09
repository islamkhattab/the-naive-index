#!/usr/bin/env bash
# Andon cord: after an Edit/Write on a .ts/.tsx file, run a fast type check in that file's checkout.
# Wired as a PostToolUse hook (matcher: Edit|Write). Exit 2 feeds the errors back to the agent.
set -uo pipefail

input=$(cat)
file=$(printf '%s' "$input" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); print((d.get("tool_input") or {}).get("file_path",""))' 2>/dev/null)

case "$file" in
  *.ts|*.tsx) ;;
  *) exit 0 ;;
esac
[ -f "$file" ] || exit 0

root=$(git -C "$(dirname "$file")" rev-parse --show-toplevel 2>/dev/null) || exit 0
[ -f "$root/tsconfig.json" ] && [ -x "$root/node_modules/.bin/tsc" ] || exit 0

out=$(cd "$root" && node_modules/.bin/tsc --noEmit --pretty false 2>&1)
status=$?
if [ $status -ne 0 ]; then
  printf 'Type check failed after editing %s (andon cord). Fix before continuing:\n%s\n' "${file#"$root"/}" "$(printf '%s' "$out" | head -n 30)" >&2
  exit 2
fi
exit 0
