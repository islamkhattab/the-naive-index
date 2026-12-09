#!/usr/bin/env bash
# Merge queue: merge ONE stream branch into the integration branch, re-run the checks on the
# combined code, and commit only if they pass. Usage: bash scripts/factory-merge.sh <branch>
set -euo pipefail

branch=${1:?usage: factory-merge.sh <branch>}
root=$(git rev-parse --show-toplevel)
cd "$root"
base=$(python3 -I -c 'import json; print(json.load(open("factory/config.json"))["base"])')

[ "$(git branch --show-current)" = "$base" ] || { echo "checkout $base first" >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "$base has uncommitted changes" >&2; exit 1; }

decision=$(node scripts/factory.mjs approve "$branch" | python3 -I -c 'import json,sys; print(json.load(sys.stdin)["decision"])')
if [ "$decision" != "MERGE" ] && [ "${FACTORY_OPERATOR_APPROVED:-}" != "$branch" ]; then
  echo "approve says $decision for $branch. Re-run with FACTORY_OPERATOR_APPROVED=$branch once the operator has reviewed it." >&2
  exit 1
fi

if ! git merge --no-ff --no-commit "$branch"; then
  git merge --abort || true
  echo "merge conflict: rebase $branch onto $base and retry" >&2
  exit 1
fi

run() { echo "▶ $*"; if ! eval "$*"; then echo "✖ '$*' failed on the merged result; aborting merge" >&2; git merge --abort; exit 1; fi; }
run npm ci --silent
run npm run check
run npm run e2e
run npm run build

node scripts/factory.mjs record "${branch%%-*}" merge-queue "{\"branch\":\"$branch\",\"result\":\"merged\"}" >/dev/null
git add factory/runs
git commit -q -m "Merge $branch into $base (factory merge queue: check, e2e, build green)"
echo "{\"branch\":\"$branch\",\"result\":\"merged\",\"sha\":\"$(git rev-parse --short HEAD)\"}"
