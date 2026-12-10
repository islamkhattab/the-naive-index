---
description: "Tasks for 004 data pipeline (stream s4)"
---

# Tasks: Data Pipeline

**Input**: `specs/004-data-pipeline/`. Read plan.md, spec.md, research.md, data-model.md,
contracts/ and quickstart.md.

**Tests**: These are required. Constitution principle 4 and CLAUDE.md rule 1 call for
`superpowers:test-driven-development`. Every test task comes before the implementation it covers,
and it must be **seen to fail first**.

**Format**:
- Each task is `[ID] [P?] [Story] Description`, then `Files:` and `Check:`.
- Every task names the files it touches and its check.
- Pure modules take the clock (`now`) and `fetchImpl` as parameters. They never call `Date.now()`
  or `new Date()` without arguments.

**Ownership**: touch only s4 paths (collisions.md §2, plus `config/pipeline.ts` per HR-1).
- Never edit `lib/**`, `lib/schema.ts`, `config/signals.config.ts`, `config/overrides.json`,
  `package.json`, the lockfile, `ci.yml`, `app/**` or `components/**`.
- `scripts/fetch.ts` and `.github/workflows/refresh.yml` are escalate paths. Build them; the operator
  reviews them at merge.
- Never read `.env*` or `*.pem`, and never print secret values.

## Phase 1: Setup

- [ ] T001 Rebase `s4-pipeline` onto `mvp` and confirm the baseline is green. Create the empty folders `scripts/readings/`, `tests/unit/pipeline/` and `tests/fixtures/sources/`.
  - Files: none (folders only).
  - Check: `npm ci && npm run check` exits 0 before any change.
- [ ] T002 [P] Hand-build recorded FRED responses in the real JSON shape (`observations[]` with string values; `release_dates[]`).
  - Files:
    - `tests/fixtures/sources/DGS2.json`, `DFEDTARU.json`, `DGS10.json`, `T10YIE.json`, `DFII10.json`, `DCOILBRENTEU.json`, `CPIAUCSL.json` (≥ 24 monthly obs), `PAYEMS.json` (≥ 12 monthly obs);
    - `release-cpi.json`, `release-jobs.json` (past and future dates around 2026-12-09);
    - `malformed.json`, `DGS10-out-of-range.json`;
    - `README.md` saying the values are hand-built and listing the hand-computed expected readings used by the tests.
  - Include at least one `"."` value and a holiday gap (2026-11-26).
  - Check: every file parses as JSON (asserted in T008).
- [ ] T003 [P] Create `config/pipeline.ts` exactly as in `contracts/pipeline-config.md`: FRED base URL, timeout, retry, series ranges and lookbacks, release ids, ET slots, the 45-min window, reading templates, the Fed-path label table and `freshness.maxTradingDays`.
  - Files: `config/pipeline.ts`.
  - Check: `npm run typecheck`, then T004 passes after T005.

## Phase 2: Foundational (blocks every story)

- [ ] T004 [P] Write the failing config test. It covers the contract rules: every FRED signal in `signals.config.ts` has a reading entry, only the 8 permitted series ids appear, ranges are ordered, slots are sorted, label maxima ascend, and templates use only the allowed tokens.
  - Files: `tests/unit/pipeline/pipeline-config.test.ts`.
  - Check: `npm test -- tests/unit/pipeline/pipeline-config.test.ts` fails, because the schema is missing.
- [ ] T005 Add the zod `PipelineConfig` schema and a `checkPipelineConfig(pipeline, signals)` that returns problems.
  - Files: `scripts/readings/pipeline-config.ts`.
  - Check: T004 passes.
- [ ] T006 [P] Write failing schedule tests (cover US1-AS2):
  - `etToUtc` across 2026-03-08 and 2026-11-01;
  - `slotsOn` returns 5 slots on a trading day and none on a weekend or on 2026-11-26;
  - `slotOf` looks back across a weekend;
  - `shouldRun`: served at slot +0 and +44 min, not at +46 min, not before the slot, not when `lastSlot ≥ slot`, and the returned slot is never after `now`;
  - `nextSlot` skips a Friday evening to Monday 09:30 and skips holidays.
  - Files: `tests/unit/pipeline/schedule.test.ts`.
  - Check: fails first.
- [ ] T007 Implement `etToUtc`, `slotsOn`, `slotOf`, `shouldRun` and `nextSlot` (data-model.md `Slot`). They are pure and use `Intl` plus `isTradingDay` from `lib/calendar.ts`.
  - Files: `scripts/schedule.ts`.
  - Check: T006 passes.
- [ ] T008 [P] Write failing observation-parser tests (data-model.md `RawSeries.observations`): `"."` is skipped, the result is sorted ascending, an out-of-range value or a malformed body or zero valid observations means `failed`, and every fixture from T002 parses.
  - Files: `tests/unit/pipeline/observations.test.ts`.
  - Check: fails first.
- [ ] T009 Implement `parseObservations(body, range)` and `parseReleaseDates(body)`, each validated with zod. They produce data-model.md `RawSeries.observations` and `RawSeries.status`.
  - Files: `scripts/readings/observations.ts`.
  - Check: T008 passes.
- [ ] T010 [P] Write failing fetch tests with an injected `fetchImpl` (data-model.md `RawSeries`; research R4):
  - URL params per R2;
  - 3 attempts on 5xx, 429 or network errors; no retry on 400;
  - a timeout gives `failed`;
  - all calls start in parallel;
  - `failSources` skips the call;
  - **no error string, `RawSeries` or thrown message contains the test key** (`redact` replaces `api_key`).
  - Files: `tests/unit/pipeline/fetch.test.ts`.
  - Check: fails first.
- [ ] T011 Implement `fetchSeries`, `fetchReleaseDates`, `fetchAll({ apiKey, fetchImpl, failSources, now })` and `redact(url)`, using `AbortSignal.timeout` and the config backoff. They return data-model.md `RawSeries.id`, `RawSeries.status`, `RawSeries.observations` and `RawSeries.error` (redacted). **Escalate path.**
  - Files: `scripts/fetch.ts`.
  - Check: T010 passes. `grep -n "console" scripts/fetch.ts` shows no logging of URLs.
- [ ] T012 [P] Write failing store tests:
  - bootstrap for a missing `latest`, `history`, `human`, `readings` or `releases` file (data-model.md `ReadingsCache`, `ReleasesCache`);
  - `writeJsonStable` produces byte-identical output twice;
  - writes go to a temp file and then a rename;
  - `upsertHistory` replaces the entry for the same slot and appends a new slot (data-model.md `HistoryUpsert`);
  - the history output contains no `value` or `spark` keys and no `hySpread` value (FR-005 scan);
  - 220 synthetic entries serialize to less than 1 MB (edge case "Long history").
  - Files: `tests/unit/pipeline/store.test.ts`.
  - Check: fails first.
- [ ] T013 Implement `readDataDir`, `writeDataDir`, `writeJsonStable`, `upsertHistory` (data-model.md `HistoryUpsert`), and the data-model.md `ReadingsCache` and `ReleasesCache` schemas (reusing `Reading` and `BoardInput.shape.releases` from `lib/schema.ts`).
  - Files: `scripts/readings/store.ts`.
  - Check: T012 passes.

**Checkpoint**: `npm run check` is green.

## Phase 3: User Story 3, Correct readings from raw series (P1)

**Goal**: every FRED signal's `Reading`, and the human input, are computed correctly.
**Independent test**: `npm test -- tests/unit/pipeline/{daily,fed-path,cpi,jobs,human-input}.test.ts`.

- [ ] T014 [P] [US3] Write failing daily-reading tests (data-model.md `Reading` table):
  - `value` and `asOf` are the latest valid observation;
  - `value20d` is taken on or before `shiftTradingDays(asOf, −20)` across the 2026-11-26 holiday;
  - `spark` has 5 points at −20, −15, −10, −5 and 0;
  - `display` and `note` follow the templates.
  - Files: `tests/unit/pipeline/daily.test.ts`.
  - Check: fails first.
- [ ] T015 [P] [US3] Write failing Fed-path tests (US3-AS2): `hikes = round1((DGS2 − DFEDTARU)/0.25)` with DFEDTARU on or before the DGS2 date; the 20-day value; the label from the config table at each boundary.
  - Files: `tests/unit/pipeline/fed-path.test.ts`.
  - Check: fails first.
- [ ] T016 [P] [US3] Write failing CPI tests (US3-AS1):
  - YoY of the latest print, hand-computed from the fixture;
  - `inputs` `{ yoy, yoyPrev, yoyPrev2 }` from the last 3 prints and `inputs20d` one print back;
  - the result satisfies 001's `falling` rule for a falling series;
  - fewer than 15 observations gives `failed`.
  - Files: `tests/unit/pipeline/cpi.test.ts`.
  - Check: fails first.
- [ ] T017 [P] [US3] Write failing jobs tests (US3-AS5): `value` is the 3-month average of the MoM `PAYEMS` changes, hand-computed; `value20d` is the previous average; `spark` holds the last 5 averages.
  - Files: `tests/unit/pipeline/jobs.test.ts`.
  - Check: fails first.
- [ ] T018 [P] [US3] Write failing human-input tests (US3-AS3 and AS4; data-model.md `HumanInput`):
  - `none` gives `null`;
  - a valid spy input gives a reading with `readAt = now`, and the merge leaves `aiTrade` and `hySpread` unchanged;
  - a non-https link, a 121-character note or `"Spread 3.1%"` for `hySpread` each throw with the reason.
  - Files: `tests/unit/pipeline/human-input.test.ts`.
  - Check: fails first.
- [ ] T019 [US3] Implement the shared template formatter, then `dailyReading(series, ctx)`. It fills data-model.md `Reading` (the yield10/breakeven10/realYield/brent row: `value`, `value20d`, `asOf`, `spark`), with `display` and `note` from `config/pipeline.ts`.
  - Files: `scripts/readings/format.ts`, `scripts/readings/daily.ts`.
  - Check: T014 passes.
- [ ] T020 [P] [US3] Implement `fedPathReading(dgs2, fedTarget, ctx)`, filling the data-model.md `Reading` fedPath row.
  - Files: `scripts/readings/fed-path.ts`.
  - Check: T015 passes.
- [ ] T021 [P] [US3] Implement `cpiReading(series, ctx)`, filling the data-model.md `Reading` cpi row (`inputs` and `inputs20d`).
  - Files: `scripts/readings/cpi.ts`.
  - Check: T016 passes.
- [ ] T022 [P] [US3] Implement `jobsReading(series, ctx)`, filling the data-model.md `Reading` jobs row.
  - Files: `scripts/readings/jobs.ts`.
  - Check: T017 passes.
- [ ] T023 [P] [US3] Implement `toHumanReading(env, now)` and `mergeHuman(human, reading)` per data-model.md `HumanInput`, validated with `HumanReading` and `HumanReadings` from `lib/schema.ts`.
  - Files: `scripts/readings/human-input.ts`.
  - Check: T018 passes.

## Phase 4: User Story 4, Events and holidays stay current (P2, but needed by US1)

**Goal**: CPI and jobs release instants feed the board, and a cached list covers a fetch failure.
**Independent test**: `npm test -- tests/unit/pipeline/releases.test.ts`.

- [ ] T024 [P] [US4] Write failing release tests (US4-AS1 and AS2):
  - FRED dates become 08:30 ET in UTC (13:30Z in December, 12:30Z in July);
  - only dates within `[now − keepPastDays, now + keepFutureDays]` are kept, sorted;
  - feeding them through `buildBoard` gives `events` with the next CPI and jobs at tier 1 plus the static FOMC date;
  - a failed fetch returns the `releases.json` cache, flagged as failed.
  - Files: `tests/unit/pipeline/releases.test.ts`.
  - Check: fails first.
- [ ] T025 [US4] Implement `toReleaseInstants(dates, events.releaseTimeET, now, cfg)` (using `etToUtc` from data-model.md `Slot`) and `releasesOrCache(raw, cache)`, producing data-model.md `ReleasesCache`.
  - Files: `scripts/readings/releases.ts`.
  - Check: T024 passes.

## Phase 5: User Story 1, The board updates itself (P1)

**Goal**: one live run fetches, scores and writes the files. The workflow schedules it, builds, commits and deploys.
**Independent test**: `npm test -- tests/unit/pipeline/live-run.test.ts tests/unit/pipeline/workflow.test.ts`.

- [ ] T026 [P] [US1] Write failing `compute` tests: with every source ok, the 7 FRED signals each get a `Reading` that passes `Reading.parse`, and the signal-to-series mapping matches `config/pipeline.ts`.
  - Files: `tests/unit/pipeline/compute.test.ts`.
  - Check: fails first.
- [ ] T027 [P] [US1] Write failing run-record tests (data-model.md `RunRecord`): the record is built from the sources and the board; every error is redacted; the Markdown summary has one row per source.
  - Files: `tests/unit/pipeline/run-record.test.ts`.
  - Check: fails first.
- [ ] T028 [P] [US1] Write failing live-run tests against a temp data dir and the recorded fixtures, using `runLive` from `contracts/data-cli-live.md`:
  - **AS1**: all 5 files are written; `latest.json` passes `Latest.parse`; history has one more entry; a scheduled run leaves `human.json` byte-identical.
  - **AS4**: the same `now` twice gives byte-identical files, and a second scheduled call in the same slot returns `skipped` (exit 10).
  - **AS3.3**: a manual run with spy input updates `human.json`, and the board's spy tile reads `source.kind = "human"`.
  - `asOf` equals the slot and is never after `now`; `nextRefresh` equals `nextSlot`.
  - A missing `FRED_API_KEY` is fatal and writes nothing.
  - An expired `holidays.expires` (injected config) is fatal and writes nothing.
  - A manual run on a Saturday and on 2026-11-26 keeps each market reading's `asOf` from the fetched data (nothing newer is invented), and its history entry replaces that of `slotOf(now)` (edge case "Weekend or holiday run").
  - Files: `tests/unit/pipeline/live-run.test.ts`.
  - Check: fails first.
- [ ] T029 [US1] Implement `computeReadings(raw, cache, ctx)`, which returns `{ readings, failed, fallback }`.
  - Files: `scripts/readings/compute.ts`.
  - Check: T026 passes.
- [ ] T030 [US1] Implement `buildRunRecord` and `toStepSummary` per data-model.md `RunRecord` (all fields; `sources[].error` redacted).
  - Files: `scripts/readings/run-record.ts`.
  - Check: T027 passes.
- [ ] T031 [US1] Add live mode:
  - `runLive` and the flags `--live`, `--data-dir`, `--now`, `--manual` and `--fail-source`;
  - exit codes 0, 3, 10, 1 and 2 per `contracts/data-cli-live.md`;
  - `buildBoard(..., { mode: "live", overrides: OverridesConfig.parse(config/overrides.json) })`;
  - config validated first (`checkSignalsConfig`, `checkPipelineConfig` and the zod config schemas), so an invalid config is fatal (exit 1);
  - fixture mode is left unchanged; `unknownArgument` is extended for the new flags.
  - Files: `scripts/build-data.ts`.
  - Check: T028 passes, and the existing `tests/unit/scoring/data-cli.test.ts` and `golden.test.ts` still pass.
- [ ] T032 [P] [US1] Write a failing workflow guard test that reads `.github/workflows/refresh.yml` as text and asserts:
  - the cron is `7,37 13-22 * * 1-5`;
  - the triggers are `workflow_dispatch` (with the 5 typed inputs and `signal` default `none`) and `push: main`;
  - `concurrency.group: refresh` with `cancel-in-progress: false`;
  - `permissions` is only `contents: write`;
  - no `${{ inputs.` or `${{ secrets.` appears inside a `run:` block;
  - every `uses:` is pinned to a 40-character SHA;
  - the step order is data, then check-fresh, then build, then secret scan, then commit, then deploy, then fail-if-partial;
  - the commit is guarded to `refs/heads/main`;
  - a secrets-present step runs before the data step and fails when `CLOUDFLARE_API_TOKEN` or `CLOUDFLARE_ACCOUNT_ID` is empty, or when `FRED_API_KEY` is empty on non-push events (FR-008, edge case "Secrets missing");
  - the cards step is guarded by `[ -f scripts/render-cards.tsx ]` and comes before build (FR-006).
  - Files: `tests/unit/pipeline/workflow.test.ts`.
  - Check: fails first.
- [ ] T033 [US1] Write the workflow per `contracts/refresh-workflow.md` and research R8, R9, R11, R12 and R14. **Escalate path.**
  - Files: `.github/workflows/refresh.yml`.
  - Check:
    - T032 passes;
    - actionlint 1.7.7 reports no findings (`docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.7`, or the official 1.7.7 release binary in a scratch dir), never added to `package.json`;
    - the action SHAs are resolved with `gh api`.

## Phase 6: User Story 2, One broken source never breaks the board (P1)

**Goal**: a failed or invalid source falls back. Then the run commits, deploys and exits non-zero.
An invalid board writes nothing.
**Independent test**: `npm test -- tests/unit/pipeline/failures.test.ts`.

- [ ] T034 [P] [US2] Write failing failure tests against a temp data dir:
  - **AS1**: a 500, a timeout or `failSources: ["DGS10"]` keeps the cached `yield10` reading with its original `asOf`, every other signal updates, the files are written and the result is `partial` (exit 3). With a `now` 3 trading days after the cached `asOf`, exactly `yield10` is `stale` (SC-002).
  - **AS2**: a malformed or out-of-range body is treated the same way, and the bad value appears nowhere in the output.
  - With no cache, the signal is `null`, the tile reads "not read yet", it is left out of the index, and the run is partial.
  - **AS3**: a board that fails `Latest.parse` or a `buildBoard` throw (an injected reading with a future `asOf`) means no file changes (mtime and bytes unchanged) and `fatal` (exit 1).
  - A release-date failure uses the cache and ends `partial`.
  - Files: `tests/unit/pipeline/failures.test.ts`.
  - Check: fails first.
- [ ] T035 [US2] Complete the fallback and failure paths: cache fallback per signal, the failed-source list in the run record, validate-everything-then-write ordering, and the exit-code mapping.
  - Files: `scripts/readings/compute.ts`, `scripts/build-data.ts`.
  - Check: T034 passes, and T028 still passes.

## Phase 7: Edge case, an old board never ships as live

- [ ] T036 [P] Write failing freshness tests:
  - a board 2 trading days old passes;
  - one 3 trading days old fails;
  - a weekend between Friday 16:30 and Sunday passes;
  - the Dec 8 fixture checked at 2026-12-14 fails;
  - `--check-fresh` exits 1 or 0 accordingly.
  - Files: `tests/unit/pipeline/freshness.test.ts`.
  - Check: fails first.
- [ ] T037 Implement `checkFresh` and the `--check-fresh` flag. The workflow step from T033 already calls it.
  - Files: `scripts/readings/freshness.ts`, `scripts/build-data.ts`.
  - Check: T036 passes.

## Phase 8: Polish and cross-cutting

- [ ] T038 [P] Write a purity and secrecy test:
  - no file under `scripts/readings/` or in `scripts/schedule.ts` calls `Date.now(` or `new Date()` with no arguments;
  - no `app/`, `components/` or `lib/` file imports `scripts/` or reads `process.env.FRED_API_KEY`;
  - `scripts/fetch.ts` never logs.
  - Files: `tests/unit/pipeline/purity.test.ts`.
  - Check: `npm test -- tests/unit/pipeline/purity.test.ts` passes.
- [ ] T039 [P] Read quickstart.md and `contracts/data-cli-live.md` and fix any drift from the built flags and exit codes. Don't edit specs/001 (not s4-owned).
  - Files: `specs/004-data-pipeline/quickstart.md`, `specs/004-data-pipeline/contracts/data-cli-live.md`.
  - Check: `grep -n "arrives with 004" scripts/build-data.ts` returns nothing, and every flag in the contract appears in `VALUE_FLAGS`/`KNOWN_FLAGS`.
- [ ] T040 Run the offline quickstart: `npm test -- tests/unit/pipeline` and actionlint, then record the timings of a local `--live --now` run against a stubbed `fetchImpl`. Leave the evidence notes in the commit message, not in a report file.
  - Files: none.
  - Check: every pipeline test passes, and the local run takes ≤ 60 s.
- [ ] T041 Final verification (`superpowers:verification-before-completion`).
  - Files: none.
  - Check: `npm run check`, `npm run e2e` and `npm run build` all exit 0; `git status` is clean after commit; `git diff mvp --stat` shows only s4-owned paths plus `config/pipeline.ts`.

## Dependencies and execution order

- Setup (T001–T003) → Foundational (T004–T013) → US3 (T014–T023) and US4 (T024–T025) in parallel → US1 (T026–T033) → US2 (T034–T035) → Phase 7 → Polish.
- US1 depends on US3 and US4 (readings and release instants). US2 extends US1's run path.
- Within each phase, the test task comes before its implementation. Tasks marked [P] touch different files.
- T031, T035 and T037 all edit `scripts/build-data.ts`, so run them in sequence.

## Parallel examples

- Foundational tests: T004, T006, T008, T010 and T012 together, then their implementations.
- US3: T014–T018 together; then T019, followed by T020–T023 together.
- US1: T026, T027, T028 and T032 together.

## Implementation strategy

1. MVP = Phases 1–5: a scheduled run produces a valid board from live data and deploys it.
2. Then US2, which hardens failure handling (a PRD §12 acceptance check, so required before merge).
3. Then the freshness guard and polish.
4. US1-AS3 (< 2 min on CI) and SC-005 (values match FRED) are **manual** checks in the operator dry
   run (hub-requests OP-3). The builder can't run them without secrets.
