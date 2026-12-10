# Implementation Plan: Data Pipeline

**Branch**: `s4-pipeline` (stream s4, wave 2) | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/004-data-pipeline/spec.md`

## Summary

Add **live mode** to `npm run data` and one GitHub Actions workflow, `refresh.yml`, that runs it on a
schedule, on a manual human reading, and on pushes to `main`.

Live mode does five things:
1. Gate the run with a pure `shouldRun(nowUtc, lastSlot)`.
2. Fetch 8 FRED series and 2 release-date lists, with a timeout, bounded retry and `api_key` redaction.
3. Turn raw series into engine `Reading`s with pure, unit-tested functions under `scripts/readings/`.
4. Fall back to the last good reading per signal when a source fails.
5. Feed everything to the merged `buildBoard` (001) in `mode: "live"`, validate with `Latest`, then
   write `latest.json`, upsert one compact `history.json` entry per slot, and write two caches
   (`readings.json`, `releases.json`).

The workflow builds the static site with the `data` branch files, commits the data, deploys with
`wrangler pages deploy` (direct upload), and then fails the job if any source failed.

No new dependency: Node 24 `fetch` and `AbortSignal.timeout`, `Intl` time zones, and the
already-pinned `tsx`, `zod` and `wrangler` cover everything (research R1).

## Technical Context

**Language/Version**: TypeScript 5.9.3 (strict), Node 24 LTS (`.nvmrc`)

**Primary Dependencies** (all already pinned in `package.json`; none added):
- `zod` 4.6.7: validation.
- `tsx` 4.23.15: runs `scripts/*.ts`.
- `wrangler` 4.172.1 (dev): Pages direct upload.
- `vitest` 5.1.2: tests.
- Node built-ins: `fetch`, `AbortSignal.timeout`, `Intl.DateTimeFormat`, `node:fs`.

**Storage**: JSON files on the `data` branch: `latest.json`, `history.json`, `human.json`, plus two
new caches, `readings.json` and `releases.json`. No database.

**Testing**: Vitest unit tests under `tests/unit/pipeline/`, with recorded FRED responses under
`tests/fixtures/sources/`. `fetch` is injected, so tests never touch the network. The workflow is
checked with `actionlint` 1.7.7 (Docker image or release binary, not installed) plus a manual dry run.

**Target Platform**: GitHub Actions `ubuntu-latest` (cron and dispatch) and Cloudflare Pages (static).

**Project Type**: Build-time data pipeline for a static Next.js site.

**Performance Goals**: A whole scheduled run takes less than 2 minutes. Budget: fetch, score and
render ≤ 60 s; cached install ≤ 20 s; build and deploy ≤ 40 s (FR-010). The 10 HTTP calls run in parallel.

**Constraints**:
- Secrets are read from CI env only and never logged (FR-009).
- Workflow inputs reach scripts through `env:` only, never `${{ }}` inside `run:`.
- Idempotent per slot.
- A scheduled run's `asOf` is the slot time and is never in the future.

**Scale/Scope**: 10 HTTP calls a run, 5 runs a weekday, about 200 history entries a month
(< 1 MB).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Principle | Result | How this plan satisfies it |
|---|---|---|---|
| 1 | One-Weekend Scope | Pass | 10 FRs. The visible result is fresh `latest.json`/`history.json` and a redeployed site. No status dashboard and no alerts (Out of Scope) |
| 2 | Receipts, Not Vibes | Pass | Every reading carries its FRED observation date as `asOf`. A failed source keeps its old reading **and its original date** (from `readings.json`), so 001's 2-trading-day rule greys it honestly. Only the public-domain or citation-only FRED series in Technology & Constraints are fetched. Human readings come only from typed `workflow_dispatch` inputs validated by `HumanReading` (no copied figures in `hySpread` notes). No scraping, no LLM |
| 3 | Configuration, Not Code | Pass (see Complexity Tracking) | Series ids, lookbacks, plausible ranges, timeouts, retries, schedule slots, gate window, release ids, display formats, note templates, the Fed-path "hikes priced" label table, and the freshness limit all go in a new `config/pipeline.ts`. Overrides are read from `config/overrides.json` and applied by 001's engine |
| 4 | Pure, Test-First Math | Pass | `lib/` is reused, not changed. Pipeline math (`scripts/readings/*`, `scripts/schedule.ts`) is pure: the clock and `fetch` are parameters. Tasks put each test before its implementation. The Dec 8 golden test stays untouched and still runs in `npm run check` |
| 5 | Static and Zero-Cost | Pass | Static export deployed by direct upload. `FRED_API_KEY`, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` exist only as Actions secrets in the job env. Nothing under `app/` or `components/` imports pipeline code. A post-build scan of `out/` and the data dir for the secret values fails the job if one appears (SC-004) |
| 6 | Idempotent, Fail Loud, Serve Stale | Pass | Cron every 30 min, 13:00–22:59 UTC Mon–Fri, gated to the 5 ET slots. A concurrency group stops runs from overlapping. Same inputs give byte-identical files, and history is upserted per slot. One failed source means fallback, commit, deploy, then exit non-zero. An invalid board or a missing secret means nothing is written and the job exits non-zero. Pages keeps serving the last deployment when the job fails. `Latest.parse` runs before writing, and `app/board.ts` re-validates at build |
| 7 | Parody and Honesty Guardrails | Pass | No posts or UI are added. Source terms were confirmed 2026-12-09 for the FRED series (spec Assumptions). ICE, S&P and Nasdaq are never fetched |
| 8 | Accessible Corkboard | N/A | No UI in this slice |
| 9 | PRD Over Pixels | Pass | Signal ids, series and definitions follow PRD §5 and §7. Fixture display strings are not copied as rules |
| 10 | Verification and Branch-Scoped Git | Pass | Every acceptance scenario keeps its check tag (unit, or manual for US1-AS3). The final task runs `npm run check`, `npm run e2e` and `npm run build`. Commits go only to `s4-pipeline`. Escalate paths touched: `scripts/fetch.ts` and `.github/workflows/refresh.yml`, both operator-reviewed. `package.json` and the lockfile are **not** touched |
| — | Technology & Constraints | Pass | Node 24, exact pins unchanged, no new package. FRED series exactly as listed. No market feed |
| — | Left Out | Pass | No DB, server, API route, auth, chart library, monetization or AI copy |

**Post-design re-check (after Phase 1)**: still all Pass or N/A. The design adds one config file
(`config/pipeline.ts`) and two data-branch cache files. Both are recorded in Complexity Tracking. No
schema or hub-owned file changes. Ownership updates go to the hub as HR-1.

## Project Structure

### Documentation (this feature)

```text
specs/004-data-pipeline/
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── data-cli-live.md     # `npm run data -- --live | --check-fresh` contract, exit codes
│   ├── refresh-workflow.md  # triggers, inputs, steps, secrets, ordering
│   └── pipeline-config.md   # config/pipeline.ts shape
├── hub-requests.md      # requests to the hub and operator gates
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
config/
└── pipeline.ts               # NEW (s4): series, ranges, timeouts, slots, copy templates, freshness
scripts/
├── fetch.ts                  # NEW, escalate: FRED observations + release dates; timeout, retry, redaction
├── schedule.ts               # NEW: etToUtc, slotsOn, slotOf, shouldRun, nextSlot (pure)
├── build-data.ts             # EXTEND: --live, --check-fresh (fixture mode unchanged)
└── readings/
    ├── observations.ts       # parse FRED body: skip ".", range-check, sort
    ├── daily.ts              # yield10, breakeven10, realYield, brent
    ├── fed-path.ts           # (DGS2 − DFEDTARU) / 0.25 + label table
    ├── cpi.ts                # YoY, prev prints, inputs20d, spark
    ├── jobs.ts               # 3-month average payroll change
    ├── releases.ts           # release dates → UTC instants (08:30 ET, DST-aware), cache fallback
    ├── compute.ts            # all readings + per-signal fallback + failed-source list
    ├── human-input.ts        # dispatch inputs → validated HumanReading; merge into human.json
    ├── pipeline-config.ts    # zod schema + checkPipelineConfig for config/pipeline.ts
    ├── store.ts              # read/bootstrap/write data dir; history upsert per slot; stable JSON
    ├── freshness.ts          # board max-age guard (stale-fixture edge case)
    └── run-record.ts         # run record (job log + step summary), secret-free
.github/workflows/
└── refresh.yml               # NEW, escalate: schedule + dispatch + push(main); build, commit data, deploy
tests/
├── fixtures/sources/         # recorded FRED responses (hand-built, small)
└── unit/pipeline/            # one test file per module + live-run integration test
```

**Structure Decision**: Single Next.js project. All new code sits in s4-owned paths from
`docs/factory/collisions.md` §2 (`scripts/fetch.ts`, `scripts/readings/**`, `scripts/schedule.ts`,
live mode in `scripts/build-data.ts`, `refresh.yml`, `tests/unit/pipeline/**`,
`tests/fixtures/sources/**`). The two exceptions are the new `config/pipeline.ts` and the data-branch
caches, which HR-1 asks the hub to record. `lib/` is imported, never edited.

## Key design decisions (details in research.md)

- **D1 Gate window**: a slot is served when `slot ≤ now ≤ slot + 45 min` and `lastSlot < slot`. This
  is the spec's ±45 min narrowed to its non-negative half, because the spec also says "a run never
  writes an `asOf` in the future" and AS4 says `asOf` is the slot time. With crons at `:07` and `:37`,
  every slot still gets a run within 30 min (R3).
- **D2 Last good reading**: FR-004 says to fall back to "the previous reading … from `latest.json`".
  A `BoardSignal` lacks `value20d`, `inputs` and `inputs20d`, and once an override is active it holds
  the override value. So the last good engine `Reading` per FRED signal is cached in
  `data/readings.json` on the `data` branch. This keeps the original observation date the spec asks
  for (R6).
- **D3 Release-date cache**: the "last known event list" for US4-AS2 is `data/releases.json`. When the
  fetch fails, the cache is used, the source is listed as failed and the run ends partial (non-zero).
- **D4 Step order**: build → commit data → deploy → fail if partial. The deploy-failure edge case
  requires that "the data is still committed". FR-007 lists deploy before commit, but the edge case
  decides the order (R9).
- **D5 Stale-board guard**: `npm run data -- --check-fresh` runs in `refresh.yml` before deploy. It
  fails the production deploy when `latest.json.asOf` is more than `pipeline.freshness.maxTradingDays`
  trading days old. Local and CI builds of the Dec 8 fixture are unaffected (R10).
- **D6 Manual runs**: a `workflow_dispatch` run bypasses the gate. Its `now` and a new human reading's
  `readAt` are the wall clock truncated to the minute. Its history entry replaces the entry of the same
  slot (`slotOf(now)`), so history keeps one entry per slot.
- **D7 Exit codes**: 0 ok, 3 partial (written, some sources failed), 10 skipped (not a slot),
  1 fatal (nothing written), 2 usage. A shell wrapper in the workflow maps them to step outputs.

## Complexity Tracking

| Deviation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| New `config/pipeline.ts`, not in principle 3's file list | Principle 3 requires pipeline tuning (ranges, timeouts, slots, copy templates) to live in `config/` | Putting it in `signals.config.ts` or `site.ts` needs hub edits to escalate or hub-owned files and mixes owners. `config/scoring.ts` (001) set the precedent |
| `data/readings.json` cache, where FR-004 says "read from `latest.json`" | Fallback needs the full engine `Reading` (`inputs`, `value20d`), which `latest.json` doesn't carry and which an override masks | Rebuilding readings from `latest.json` breaks `cpi` (a rules signal needs `inputs`, so `buildBoard` throws) and drops the 20-day comparison. Changing the `Latest` schema costs a hub contract change for every consumer |
| Gate window `[slot, slot+45]`, not ±45 | Spec edge case: never write a future `asOf`, and `asOf` = slot time | ±45 would either write a future `asOf` or break idempotency |
| Commit before deploy (FR-007 lists deploy first) | The deploy-failure edge case requires the data to stay committed | Deploy-then-commit loses the slot's data and history entry whenever Pages fails |
