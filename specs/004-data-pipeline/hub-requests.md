# Hub requests: s4 pipeline

## HR-1: record s4's new files in the ownership table (`docs/factory/collisions.md` §2, hub-owned)
- **Change**: add these to the **s4 pipeline** row:
  - `config/pipeline.ts` (pipeline tuning and reading copy);
  - `data/readings.json` and `data/releases.json` (data-branch caches, written only by the pipeline).
- **Why**:
  - Principle 3 puts pipeline tuning in `config/`, and no existing owner fits.
  - The readings cache is needed because `latest.json` can't rebuild a `Reading` (plan, Complexity
    Tracking).
  - No other stream touches these files.

## HR-2: escalation notice (no hub edit, operator review at merge)
s4 touches two escalate paths from `factory/config.json`:
- `scripts/fetch.ts`, which s4 owns;
- `.github/workflows/refresh.yml`, which is new.

It does **not** touch `package.json`, the lockfile or `ci.yml`. **No new dependencies.** It reuses the
pinned `zod` 4.6.7, `tsx` 4.23.15 and `wrangler` 4.172.1. `actionlint` 1.7.7 is run through Docker or its release binary
for linting only and is never installed. The approve step will return ESCALATE. Expected.

## Operator gates (constitution principle 10; no agent acts on these)
- **OP-1 Secrets**: add the Actions secrets `FRED_API_KEY`, `CLOUDFLARE_API_TOKEN` (custom token with
  Account › Cloudflare Pages › Edit) and `CLOUDFLARE_ACCOUNT_ID`.
- **OP-2 Pages project**: confirm or create the project, for example
  `npx wrangler pages project create <name> --production-branch=main`. Then confirm the name. The
  plan assumes `the-naive-index`, set as `PAGES_PROJECT` in `refresh.yml`.
- **OP-3 Dry run from `mvp`**: `workflow_dispatch` with `--ref mvp` deploys a preview and commits no
  data. GitHub lists a dispatchable workflow only once the file exists on the default branch, so the
  first dispatch may have to wait for the `main` merge. The fallback is the local dry run in
  quickstart.md, with the operator's own key.
- **OP-4 Enable the cron**: the schedule starts when `refresh.yml` reaches `main`. The first run
  creates the orphan `data` branch. The operator should decide whether `main` pushes may deploy
  before the first data run, since the freshness guard blocks a deploy of the Dec 8 fixture.
- **OP-5 Copy review** (non-blocking): the default `display` and `note` templates and the Fed-path
  "hikes priced" labels in `config/pipeline.ts` are proposals. Edit them freely; no code change is
  needed.

## HR-3: align spec 004 text with the plan's recorded deviations (hub-owned spec)
The plan's Complexity Tracking justifies each of these. The hub should amend the spec so the
evaluator grades against matching text:
- **FR-001**: replace "nearest unserved slot within ±45 minutes" with "the latest unserved slot with `slot ≤ now ≤ slot + 45 min`". The reason is the spec's own "never a future `asOf`" rule together with `asOf` = slot time.
- **FR-004**: replace "read from the `data` branch's `latest.json`" with "read from the `data` branch's `readings.json` cache (the last good engine reading per signal)".
- **FR-007**: put the data commit before the deploy, to match the "Deploy failure" edge case.
- **Edge case "Secrets missing"**: remove "or the market key" (there is no market feed). The secrets are `FRED_API_KEY`, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- **Assumption "How data reaches the site"**: remove "a deploy hook or", since direct upload was decided.

## HR-4: one stale assertion in an 001 test (notice, hub-owned test file)
`tests/unit/scoring/data-cli.test.ts` asserted the old stub message "live mode arrives with 004" for a run
with no mode flag. Live mode now exists, so s4 changed that one assertion to `/usage: --fixture/` (the new
usage line). No other 001 test or assertion changed. Please confirm at merge, or tell s4 to keep the old text.
`unknownArgument` itself is unchanged (fixture flags only); live flags use the new `unknownLiveArgument`, so
001's "names the first unknown token" test (`--fixture --live` returns `--live`) still holds.
