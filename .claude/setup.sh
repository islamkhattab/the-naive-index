#!/usr/bin/env bash
# Install every plugin enabled in .claude/settings.json at project scope.
# Run once per clone:  bash .claude/setup.sh   (safe to re-run)
# Why: committed enabledPlugins turn plugins on but don't download them
# (https://code.claude.com/docs/en/plugins/install.md).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

command -v claude >/dev/null || { echo "Claude Code CLI not found: https://code.claude.com" >&2; exit 1; }

# The official marketplace is auto-added on first interactive run; add it for fresh machines/CI.
claude plugin marketplace add anthropics/claude-plugins-official >/dev/null 2>&1 || true

installed=$(claude plugin list --json | python3 -I -c '
import json, os, sys
cwd = os.getcwd()
for p in json.load(sys.stdin):
    if p.get("scope") == "user" or p.get("projectPath") == cwd:
        print(p["id"])
')

python3 -I -c '
import json
for pid, on in json.load(open(".claude/settings.json")).get("enabledPlugins", {}).items():
    if on: print(pid)
' | while read -r plugin; do
  if grep -qxF "$plugin" <<<"$installed"; then
    echo "ok        $plugin"
  else
    echo "install   $plugin"
    claude plugin install "$plugin" --scope project
  fi
done

echo "Done. In an open session, run /reload-plugins."
