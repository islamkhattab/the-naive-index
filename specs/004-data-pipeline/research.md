# Research: Data Pipeline (004)

Each entry gives the decision, the rationale and the alternatives. URLs are cited where a decision
isn't obvious (CLAUDE.md rule 2).

## R1. Dependencies: none added
- **Decision**:
  - HTTP uses the Node 24 global `fetch` with `AbortSignal.timeout(ms)`.
  - Time zones use `Intl.DateTimeFormat` with `America/New_York`, as `lib/calendar.ts` already does.
  - Scripts run through `tsx`. Deploys use the pinned `wrangler` devDependency through
    `npx --no-install wrangler`.
  - `actionlint` 1.7.7 is run by the builder through the `rhysd/actionlint:1.7.7` Docker image
    (or the release binary). It is never added to `package.json`.
- **Rationale**: Each of these is already present or built in. `package.json` and the lockfile are
  escalate paths, so leaving them untouched keeps s4's escalation down to `fetch.ts` and
  `refresh.yml`.
  - https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static
  - https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/
- **Alternatives**:
  - `cloudflare/wrangler-action`: a third-party action that gets secrets. The pinned CLI does the
    same job.
  - `p-retry`, `undici`, `luxon`: a few lines of tested code replace each one.

**New dependencies: none.** If the builder finds one unavoidable, it stops and files a hub request
with the exact version (C1).

## R2. FRED endpoints
- **Decision**:
  - Observations: `GET https://api.stlouisfed.org/fred/series/observations` with
    `series_id`, `api_key`, `file_type=json`, `observation_start=<now − lookback>` and `sort_order=asc`.
    Values arrive as strings, and `"."` means missing; skip those (spec edge case).
  - Release dates: `GET https://api.stlouisfed.org/fred/release/dates` with `release_id` (CPI 10,
    Employment Situation 50), `file_type=json`, `include_release_dates_with_no_data=true`,
    `sort_order=desc` and `limit=24`. This returns recent and scheduled dates. Keep those in
    `[today − 120 d, today + 400 d]`.
  - The 08:30 ET release time comes from `events.releaseTimeET` (001 config) and is converted to UTC
    with DST.
- **Rationale**:
  - https://fred.stlouisfed.org/docs/api/fred/series_observations.html
  - https://fred.stlouisfed.org/docs/api/fred/release_dates.html. Per that page, the default `false`
    hides future scheduled dates.
- **Open check (dry run)**: confirm that `include_release_dates_with_no_data=true` returns the next
  CPI date. If it doesn't, `releases.json` stays the last known list (US4-AS2) and the operator is told.

## R3. Schedule and gate
- **Decision**:
  - Cron `7,37 13-22 * * 1-5` (UTC, off-peak minutes).
  - The slots are the ET wall times `09:30, 11:30, 13:30, 15:30, 16:30` from `config/pipeline.ts`, on
    NY trading days (`isTradingDay` with `holidays.closed`).
  - `shouldRun(nowUtc, lastSlot, cfg, holidays)` returns `{ run: true, slot }` for the latest slot
    with `slot ≤ now ≤ slot + 45 min` and `slot > lastSlot`; otherwise `{ run: false }`.
  - EDT slot 09:30 = 13:30Z, EST 16:30 = 21:30Z, and both fall inside 13–22 UTC.
- **Rationale**:
  - Schedules are UTC only and may be delayed:
    https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule
  - A two-ticks-an-hour cadence guarantees a tick within 30 min of each slot.
  - Narrowing ±45 to `[slot, slot+45]` satisfies "never a future `asOf`" while `asOf` = slot
    (Complexity Tracking).
  - Tests cover 2026-03-08 and 2026-11-01 (DST), a holiday (2026-11-26), a weekend, and a late cron
    (+44 / +46 min).
- **Early-close days**: they keep the same slots. FRED values are end-of-day, so after-close slots
  only republish the same data. `holidays.earlyClose` is kept for the calendar; the gate doesn't need it.
- **Holiday-list expiry**: `buildBoard` in `mode: "live"` already throws on an expired list
  (`calendarProblems`). Live mode surfaces that as fatal (exit 1).

## R4. Fetch: timeout, retry, redaction
- **Decision**:
  - 10 s timeout per attempt and up to 2 retries (3 attempts) with 1 s and 3 s backoff, only on network
    errors, 429 and 5xx. Values live in `config/pipeline.ts`. Worst case ≈ 34 s, inside the 60 s budget.
  - All 10 calls run in parallel through `Promise.all` on settled results.
  - `redact(url)` replaces the `api_key` query value with `REDACTED`. Every error message is built
    from the redacted URL. The key is never put into an `Error`, a log line or the run record.
- **Rationale**: FR-002 and FR-009. GitHub masks registered secrets in logs, but redacting in code
  also protects local dry runs.
  https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions

## R5. Reading definitions (PRD §5)
- **Daily** (`yield10`=DGS10, `breakeven10`=T10YIE, `realYield`=DFII10, `brent`=DCOILBRENTEU):
  - `value` is the latest valid observation, and `asOf` is its date.
  - `value20d` is the latest observation on or before `shiftTradingDays(asOf, −lookbackTradingDays)`
    (20, from `config/scoring.ts`).
  - `spark` has `sparkLength` (5) points at offsets −20, −15, −10, −5 and 0 trading days, matching
    the fixture's shape.
- **Fed path**:
  - `hikes = round1((DGS2 − DFEDTARU) / 0.25)`. The DFEDTARU value is taken on or before the DGS2 date.
  - `asOf` is the DGS2 date. `value20d` and `spark` work the same way at the shifted dates.
  - `display` comes from the label table in `config/pipeline.ts`.
- **CPI**:
  - `yoy_k = round1((I_k / I_{k−12} − 1) × 100)` over monthly prints.
  - `value` = `yoy` = the latest print; `inputs` = `{ yoy, yoyPrev, yoyPrev2 }`.
  - `inputs20d` is the same triple one print earlier, and `value20d` = `yoyPrev`.
  - `spark` holds the last 5 `yoy` values. That needs 17 observations, so the fetch asks for 24
    months (the spec says at least 15).
- **Jobs**:
  - `avg3_k` is the mean of the last 3 month-over-month changes in `PAYEMS` (thousands), rounded to
    an integer.
  - `value20d` is the previous `avg3`, and `spark` holds the last 5 `avg3` values (8 observations;
    fetch 12 months).
- **Validation**: each raw observation is checked against `range[min,max]` per series in config.
  Each computed value must be finite. A failure marks the signal failed (US2-AS2).
- **Copy**:
  - `display` uses per-signal format templates, for example `{value}%` and `${value}`, with the
    decimals from config.
  - `note` uses per-signal templates with the tokens `{display20d}` and `{nextRelease}`.
    `nextRelease` uses `formatEventDate` from `lib/calendar.ts`.
  - The default copy is proposed in `config/pipeline.ts` and can be tuned by the operator. Changing
    it needs no code change (principle 3).

## R6. Fallback source: `readings.json`
- **Decision**:
  - After each run, write `data/readings.json` = `{ [signalId]: Reading }`, holding the readings used
    for the board. A fallback signal keeps its old entry, with its original `asOf`.
  - On failure, `compute` takes the cached entry. If there is none, the signal gets `null`, which
    001 renders as "not read yet" and leaves out of the index.
- **Rationale**: see the Complexity Tracking row. The cache holds only FRED-derived values, never
  licensed data.

## R7. Human input (manual dispatch)
- **Decision**:
  - The workflow inputs `signal` (choice: `none`, `spy`, `aiTrade`, `hySpread`; default `none`),
    `score` (choice −2…2), `trend`, `note` and `link` go into env vars `HUMAN_SIGNAL`, `HUMAN_SCORE`,
    `HUMAN_TREND`, `HUMAN_NOTE` and `HUMAN_LINK`.
  - `human-input.ts` builds a `HumanReading` with `readAt = now` (minute-truncated) and calls
    `HumanReading.parse`. That covers https-only links, notes of 3–120 characters and the no-figure
    rule for `hySpread`.
  - On failure it exits 1 before any file is written. On success it replaces one slot of
    `human.json` and leaves the others unchanged.
  - Scheduled runs never touch `human.json`.
- **Rationale**: spec clarification 2026-12-09b, plus the script-injection guard:
  https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions#understanding-the-risk-of-script-injections
- `signal=none` gives a plain manual refresh, with the gate bypassed.

## R8. Data branch handling
- **Decision**:
  - Check out `main` as usual. Then:
    - if `git ls-remote --exit-code --heads origin data` succeeds, a second `actions/checkout`
      (`ref: data`, `path: _data`) checks it out;
    - otherwise a bootstrap step creates an orphan branch: `git worktree add --orphan -b data _data`.
  - Live mode reads and writes `_data/` through `--data-dir _data`, bootstrapping any missing file
    from the repo's committed `data/*.json` defaults (human all null, history `[]`).
  - Then the job copies `_data/{latest,history,human}.json` to `data/` for the build.
  - It commits in `_data` with `git add *.json` only if `git status --porcelain` shows changes, as
    `github-actions[bot]`, and pushes with the job's `GITHUB_TOKEN` (`permissions: contents: write`).
- **Rationale**: commits made with `GITHUB_TOKEN` don't trigger other workflows, so there are no
  loops.
  https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/triggering-a-workflow#triggering-a-workflow-from-a-workflow.
  Bot data commits keep the repo active, so the 60-day schedule pause doesn't apply.

## R9. Order, exit codes and failure semantics
- **Order**: secrets check → install → data → copy → freshness → cards (if present) → build →
  secret scan → commit data → deploy → fail if partial.
- **Exit codes**: 0, 3, 10, 1 and 2, as in plan D7. A wrapper step maps them:
  - 10 sets `skip=true`, and the later steps are skipped;
  - 3 sets `partial=true`;
  - 1 and 2 fail the step, so nothing is committed or deployed.
- **Deploy failure**: the job fails. The data is already committed, and the next run deploys again.
- **Concurrency**: `concurrency: { group: refresh, cancel-in-progress: false }`.
  https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/control-the-concurrency-of-workflows-and-jobs
- **Push to `main`**: the data step is skipped. The job builds from the data-branch files, runs the
  freshness check and deploys.

## R10. Stale-board guard (spec edge case from s2 review SF10)
- **Decision**: `npm run data -- --check-fresh --data-dir data --now <iso>` exits 1 when
  `tradingDaysBetween(nyDate(latest.asOf), nyDate(now), holidays.closed) > pipeline.freshness.maxTradingDays`
  (default 2). It runs only in `refresh.yml`, before the production deploy.
- **Rationale**: this delivers the spec's "production build MUST fail" option without touching the
  hub-owned `app/board.ts`. `npm run build` and the e2e suite keep working on the Dec 8 fixture.
- **Alternative**: a "data delayed" UI state. It needs 002 or hub UI work, and the freshness marker
  is in DEFERRED.md.

## R11. Cloudflare Pages direct upload
- **Decision**:
  - `npx --no-install wrangler pages deploy out --project-name=<config> --branch=main --commit-hash=$GITHUB_SHA`,
    with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the step's `env`.
  - The token is a custom token with Account › Cloudflare Pages › Edit.
  - The project must exist with production branch `main`. That is an operator gate:
    `wrangler pages project create <name> --production-branch=main`.
- **Rationale**:
  - https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/
  - https://developers.cloudflare.com/workers/wrangler/commands/pages/
- **Non-main dispatches** (dry runs from `mvp`) deploy with `--branch=<ref>`, which creates a
  preview, and skip the data commit. This keeps production data clean during UAT.

## R12. Secret scan (SC-004)
- **Decision**: after the build, `grep -rqF -- "$FRED_API_KEY" out _data` (and the same for the two
  Cloudflare values). A match fails the job, and the value itself is never printed (`-q`).
- **Rationale**: SC-004 asks for a scan in CI. The env-only design makes a leak unlikely, and the
  scan proves it on every run.

## R13. Run record
- **Decision**:
  - `run-record.ts` builds `{ startedAt, endedAt, slot, mode, sources: [{ id, status, error? }], fallback: string[], staleSignals: string[] }`
    with errors redacted.
  - Live mode prints it as JSON to stdout and appends a Markdown table to `$GITHUB_STEP_SUMMARY`
    when that is set.
  - The workflow adds `committed` and `deployed` lines to the summary.
- **Rationale**: spec Key Entities. The Actions UI is the dashboard (Out of Scope).

## R14. Performance
- **Decision**:
  - `actions/setup-node` with `cache: npm`, plus `actions/cache` for `.next/cache` keyed on the
    lockfile.
  - `timeout-minutes: 5` on the job.
  - The run record logs step timings. US1-AS3 is checked by hand during the dry run.
- **Risk**: a cold Next build plus the wrangler upload may exceed 40 s. The budget is checked on the
  first live run, and any overshoot goes to the hub.
