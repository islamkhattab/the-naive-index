---
description: "Tasks for 001 scoring engine (stream s1)"
---

# Tasks: Scoring Engine

**Input**: `specs/001-scoring-engine/` (plan.md, spec.md, research.md, data-model.md, contracts/, hub-requests.md)

**Tests**: Required. Constitution principle 4: every `lib/` test is written first and seen to fail
(`npm test -- <file>` shows red) before its implementation task starts. Use
`superpowers:test-driven-development`.

**Rules for every task**: work only in `/Users/islamkhattab/Documents/projects/the-naive-index-wt/s1`.
`lib/` stays pure (no I/O, no `Date.now()`, no argless `new Date()`, config passed in, never
imported). Never edit hub-owned files (`lib/schema.ts`, `data/latest.json`, `config/zones.ts`,
`config/site.ts`, `vitest.config.mts`, `package.json`) or `config/signals.config.ts` /
`config/overrides.json`. Tests write only under `os.tmpdir()`. Commit after each phase on `s1-scoring`.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [ ] T001 Check `specs/001-scoring-engine/hub-requests.md`: HR-1 and HR-4 must be **Done** on `mvp`. Rebase `s1-scoring` onto `mvp` and confirm `lib/schema.ts` exports `Reading`, `BoardInput`, `OverridesConfig`, `EventsConfig`, `HolidaysConfig`, `ScoringConfig`. If not Done, stop and report to the hub
- [ ] T002 [P] Create `config/scoring.ts` exporting `scoring`, typed `satisfies ScoringConfig`, with the Dec 8 values from data-model.md for `ScoringConfig.eventWindowHours`, `ScoringConfig.staleTradingDays`, `ScoringConfig.lookbackTradingDays`, `ScoringConfig.sparkLength`, `ScoringConfig.monthly`, `ScoringConfig.events`, `ScoringConfig.verdict.thresholds`, `ScoringConfig.verdict.labels`, `ScoringConfig.verdict.reason`, `ScoringConfig.numberWords`, `ScoringConfig.human`, `ScoringConfig.missing`, `ScoringConfig.noNextEvent`
- [ ] T003 [P] Add the 2027 FOMC decision dates (second meeting day, 14:00 ET as DST-aware UTC) to `config/events.2026-2027.json`, verified at https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm; update `verifiedAt` (research.md R13)
- [ ] T004 [P] Create the Dec 8 input fixture in `data/fixtures/dec8/readings.json`, `data/fixtures/dec8/human.json`, `data/fixtures/dec8/history.json`, `data/fixtures/dec8/overrides.json` exactly as data-model.md "Dec 8 fixture" specifies (`Reading.value`, `Reading.value20d`, `Reading.inputs`, `Reading.inputs20d`, `Reading.display`, `Reading.note`, `Reading.asOf`, `Reading.spark`; `BoardInput.now`, `BoardInput.nextRefresh`, `BoardInput.releases`); copy every display, note, link and read time from `data/latest.json` character for character
- [ ] T005 [P] Write `tests/unit/scoring/config-files.test.ts`: `EventsConfig` parses `config/events.2026-2027.json` (FOMC dates sorted, all on weekdays); `HolidaysConfig` parses `config/holidays.json` (`expires` ≥ 2027-01-31); `OverridesConfig` parses `config/overrides.json`; `ScoringConfig` parses `config/scoring.ts`; `BoardInput`, `HumanReadings`, `History`, `OverridesConfig` parse the four fixture files

## Phase 2: Foundational (calendar, used by every story)

- [ ] T006 Write failing tests `tests/unit/scoring/calendar.test.ts` for the calendar functions in contracts/engine-api.md: `nyDate` on both sides of the Nov 1, 2026 DST change; `isTradingDay` (weekend false, 2026-11-26 false, early close 2026-11-27 true); `tradingDaysBetween` (Dec 4→Dec 8 = 2, across Thanksgiving); `shiftTradingDays` (2026-12-08, −1 → 2026-12-07; −20 → 2026-11-09); `isWithinEventWindow` (0 h inside, exactly 48 h inside, 48 h + 1 ms outside, past outside); `addDays`; `nextQuarter` (2026-12-08 → 2027Q1, 2027-03-31 → 2027Q2); `formatEventDate` ("Dec 9"; "Dec 10, 8:30am"); `formatDateList` (one date, "Dec 9 and 10", "Dec 9, 10 and 11", "Dec 31 and Jan 2"); `monthName` (2026-12-10, −1 → "November"). Run and see them fail
- [ ] T007 Implement those functions in `lib/calendar.ts` with `Intl.DateTimeFormat` (`America/New_York`) and `Date.UTC` day stepping (research.md R5), replacing the I0 stubs; T006 passes
- [ ] T008 [P] Write `tests/unit/scoring/purity.test.ts`: reads `lib/score.ts`, `lib/status.ts`, `lib/verdict.ts`, `lib/calendar.ts`, `lib/history.ts`, `lib/board.ts` as text and asserts no `Date.now(`, no `new Date()`, no `node:`/`fs` import and no `@/config` import (principle 4)

**Checkpoint**: calendar green; commit.

## Phase 3: User Story 1, part A: scores, index, zone (P1)

**Goal**: band/rule scoring from config, the integer-bp index and the zone.
**Independent test**: `npm test -- tests/unit/scoring/score.test.ts`.

- [ ] T009 [US1] Write failing tests `tests/unit/scoring/score.test.ts`: for every `bands` signal in `config/signals.config.ts`, generate cases at each band edge (exactly on the edge per its inclusivity, and ±0.0001) and assert the documented score; Dec 8 values (fedPath 1.5 → 0, yield10 5.03 → −1, breakeven10 2.05 → +1, realYield 2.9 → −1, brent 91 → 0); cpi rules (each row, "falling 2 prints" vs not, "rising", catch-all 0; Dec 8 4.1/4.0/3.9 → −1); `scoreSignal` throws for human, context and event kinds; `indexFromScores` (−2000 bp → 45, +1000 → 53, −1000 → 48, all −2 → 0, all +2 → 100, weight-0 entries never move it); `zoneFor` for 0, 19, 20, 39, 40, 59, 60, 79, 80, 100; `bullRegion`/`distanceToBull` (yield10 below 4.5, breakeven10 two-sided [2.0, 2.3], cpi rule-derived 3.0, jobs target [100, 250]) per research.md R1, R3. Run and see them fail
- [ ] T010 [US1] Implement `scoreSignal`, `indexFromScores`, `zoneFor`, `bullRegion`, `distanceToBull` in `lib/score.ts` (escalate path: keep the diff to these functions); T009 passes

## Phase 4: User Story 2: status stamps (P1)

**Goal**: PRD §6 first-match status with the 48 h window and Improving test.
**Independent test**: `npm test -- tests/unit/scoring/status.test.ts`.

- [ ] T011 [US2] Write failing table tests `tests/unit/scoring/status.test.ts`: `pendingEvents` (id in `affectedBy` inside window; tier 2 ignored; exactly 48 h inside; past ignored; unrelated id ignored); `statusFor` (pending beats +2 and −2; +1 → bullish; −1 → bearish; 0 + improving → improving; 0 → neutral; null score → neutral, or pending in window); `isImproving` (score > score20d; moved toward by ≥ `improvingMinMove`; moved toward by less → false; moved away → false; null `value20d` → false; breakeven10 measured to [2.0, 2.3]; jobs −6 vs −31 → true and −6 vs −16 → false; human `trend` toward → true, flat/away → false) per research.md R4. Run and see them fail
- [ ] T012 [US2] Implement `pendingEvents`, `isImproving`, `statusFor` in `lib/status.ts` (escalate path; replaces the I0 stub signature per contracts/engine-api.md); T011 passes

## Phase 5: User Story 3: verdict and reason (P2)

**Goal**: first-match verdict, reason text, quarter.
**Independent test**: `npm test -- tests/unit/scoring/verdict.test.ts`.

- [ ] T013 [US3] Write failing tests `tests/unit/scoring/verdict.test.ts` using `config/scoring.ts` passed in: `countStatuses`; `verdictFor` one case per PRD §6 row plus precedence (index 85 with bullish 5 → Euphoria; bullish 4 + trend 1 → Bull confirmed; bullish 5 + trend null → "Leaning bull, almost confirmed"; bullish 4 + trend 0 → Leaning bull; 2/3/2/3 → "Leaning bull-moderate, not confirmed"; bearish 5 → Bear; index 19 → Bear; else Mixed); `reasonFor` (Dec 9 FOMC + Dec 10 CPI with 2 pending → "Confirms at 3–4 bullish; Dec 9 and 10 can flip two."; one event → "… Dec 9 can flip one."; no window event → the `noEvents` copy) per research.md R10. Run and see them fail
- [ ] T014 [US3] Implement `countStatuses`, `verdictFor`, `reasonFor` in `lib/verdict.ts` (escalate path; thresholds and labels only from the passed config); T013 passes

## Phase 6: User Story 5: staleness and history (P3, needed by the golden board)

**Goal**: stale flags and `delta1d`, `trend20d`, `lastFlip`.
**Independent test**: `npm test -- tests/unit/scoring/staleness.test.ts tests/unit/scoring/history.test.ts`.

- [ ] T015 [US5] Write failing tests `tests/unit/scoring/staleness.test.ts`: `isStaleDaily` (exactly 2 trading days fresh, 3 stale, weekend and 2026-11-26 skipped; brent Dec 4 on Dec 8 fresh); `isStaleMonthly` with the fixture releases (cpi asOf 2026-10-01 fresh on Dec 8; stale on 2026-12-16 once the Dec 10 release is > 2 trading days past; jobs Dec 4 release only 2 trading days past → fresh); `isStaleHuman` (readAt + 7 d exactly → stale, 1 ms before → fresh) per research.md R8. Run and see them fail
- [ ] T016 [US5] Implement `isStaleDaily`, `isStaleMonthly`, `isStaleHuman` in `lib/calendar.ts`; T015 passes
- [ ] T017 [US5] Write failing tests `tests/unit/scoring/history.test.ts`: empty history → `delta1d`, `trend20d`, `lastFlip` all null; `delta1d` uses the last board of the previous trading day (two boards that day → the later one), none → null; `trend20d` with `data/fixtures/dec8/history.json` → 6; `lastFlip` on the fixture → `{ signalId: "yield10", from: "improving", to: "bearish", at: "2026-12-05" }`; today's status differing from the last entry → `at` = today; two flips in one board → config order; event tiles ignored; `toHistoryEntry` output parses with `HistoryEntry` per research.md R9. Run and see them fail
- [ ] T018 [US5] Implement `delta1d`, `trend20d`, `lastFlip`, `toHistoryEntry` in new `lib/history.ts`; T017 passes

## Phase 7: User Story 4: config validation, overrides, the board (P2)

**Goal**: config checks (FR-008), overrides with expiry, and `buildBoard`.
**Independent test**: `npm test -- tests/unit/scoring/config.test.ts tests/unit/scoring/board.test.ts`.

- [ ] T019 [US4] Write failing tests `tests/unit/scoring/config.test.ts`: `checkSignalsConfig(signals)` returns `[]` for the real config; mutated deep copies report weights ≠ 10000 bp, a band gap, a band overlap, a rules list without the catch-all, a non-zero weight on context/event, and an empty copy field (`label`, `bullIf`, `bearIf`, `why`, `watchFor`, `post.text`); sample tuning (SC-003): a copy of the yield10 config with the 5.0 edge moved to 5.1 scores 5.05 as 0 instead of −1 through the unchanged `scoreSignal`. Run and see them fail
- [ ] T020 [US4] Implement `checkSignalsConfig` in `lib/score.ts`; T019 passes
- [ ] T021 [US4] Write failing tests `tests/unit/scoring/board.test.ts` that call `buildBoard` with the fixture inputs and injected config: `activeOverrides` (active before `expiresAt`, ignored at and after it); an active fedPath score override of +2 changes its score, status, the index and the counts and emits `override: { setAt, expiresAt, note }`; a verdict override replaces only `label` and `reason` while counts stay computed; event tiles are Pending inside the window and Neutral outside with `nextEventAt` and `display` from data-model.md; `events` lists only fomc and cpi (next occurrence each, sorted); counts exclude event tiles; human signals carry `source.kind = "human"`, `readAt`, `expiresAt = readAt + 7 d`, `value`/`spark` null, and go stale on 2026-12-15; `spark` keeps the last 5 values; zone and quarter set; output passes `Latest.parse` (data-model.md "Output: Latest" and research.md R7, R12). Run and see them fail
- [ ] T022 [US1] Replace the I0 todos in `tests/unit/scoring/golden.test.ts` (permanent): building from `data/fixtures/dec8/*` gives `JSON.stringify(board, null, 2) + "\n"` equal to the text of `data/latest.json`; index 45, zone `tabs-open`, "Leaning bull-moderate, not confirmed", counts 2/3/2/3/0; two builds are byte-identical (SC-005); one build takes < 1000 ms (SC-004). Run and see it fail against the stub (principle 4: written before `buildBoard` exists)
- [ ] T023 [US4] Implement `calendarEvents`, `activeOverrides`, `buildBoard` in new `lib/board.ts`, assembling keys in `Latest` schema order and signals in config order; T021 and T022 pass

## Phase 8: User Story 1, part B: golden board and fixture mode (P1)

**Goal**: the Dec 8 board reproduced byte for byte by `npm run data -- --fixture`.
**Independent test**: `npm test -- tests/unit/scoring/data-cli.test.ts` (the golden test T022 is already green).

- [ ] T024 [US1] Write failing tests `tests/unit/scoring/data-cli.test.ts` (contracts/data-cli.md): `runFixture({ fixtureDir: "data/fixtures/dec8", outDir: <mkdtemp> })` writes a `latest.json` equal to `data/latest.json`; spawning `npx tsx scripts/build-data.ts --fixture --out <mkdtemp>` exits 0; no `--fixture` exits 2; a temp copy of the fixture with an invalid reading exits 1 and writes nothing; `data/latest.json` is byte-unchanged after the suite
- [ ] T025 [US1] Implement `scripts/build-data.ts` (fixture mode only): parse flags, zod-validate inputs (`BoardInput.now`, `BoardInput.nextRefresh`, `BoardInput.readings`, `BoardInput.human`, `BoardInput.releases` per data-model.md) and config (`checkSignalsConfig` must return `[]`), call `buildBoard`, `Latest.parse`, write `<out>/latest.json`; export `runFixture`; run the CLI only when executed directly; T024 passes

**Checkpoint**: the MVP of this slice is done (SC-001, SC-004, SC-005); commit.

## Phase 9: User Story 1 edge cases: never-read signals (needs HR-2, HR-3)

- [ ] T026 [US1] Check HR-2 and HR-3 are **Done** on `mvp` and rebase; if not, stop and report to the hub (the rest of the slice is already mergeable for review)
- [ ] T027 [US1] Add failing cases to `tests/unit/scoring/board.test.ts`: a missing FRED reading scores 0, is `stale: true` with `value`, `spark` and `asOf` null and display/note from `config/scoring.ts`, and its weight still counts in the index; a null human reading scores 0, is stale, has `source.readAt`/`expiresAt` null, the chart link from `config/signals.config.ts` and the `human.missing` display (research.md R12). Run and see them fail
- [ ] T028 [US1] Implement the missing-reading paths in `lib/board.ts`; T027 passes

## Phase 10: Polish and verification

- [ ] T029 [P] Remove the I0 stub comments ("I0 stub", "not implemented") from `lib/score.ts`, `lib/status.ts`, `lib/verdict.ts`, `lib/calendar.ts`; confirm `git diff mvp -- lib/schema.ts data/latest.json config/signals.config.ts config/overrides.json config/zones.ts package.json` is empty
- [ ] T030 Run every step of `specs/001-scoring-engine/quickstart.md` and record the outputs for the evaluator
- [ ] T031 Run `npm run check`, `npm run e2e` and `npm run build` in the worktree; all three must pass (use `superpowers:verification-before-completion`), then commit

## Dependencies

- T001 blocks everything that imports the HR-1 schemas (T002, T004, T005 and Phase 3+).
- Phase 2 (calendar) blocks Phases 4–8.
- Order by dependency, not only priority: US1-A (score) → US2 (status) → US3 (verdict) →
  US5 (staleness, history) → US4 (config checks, overrides, board) → US1-B (golden, CLI) →
  edge cases. The golden board (US1-AS1) needs status, verdict and history, so it comes last.
- Within each phase, the test task precedes its implementation task and must be seen failing.
- T026 (HR-2/HR-3) gates only Phase 9.

## Parallel opportunities

- Phase 1: T002, T003, T004, T005 touch different files.
- T008 runs alongside T006/T007.
- After Phase 2: Phases 3, 4, 5 and the staleness half of Phase 6 touch different files
  (`score`, `status`, `verdict`, `calendar`) and can proceed in parallel; T018 (history) and
  T020 (config checks) as well. `lib/board.ts` (T023) waits for all of them.

## Implementation strategy

1. MVP = Phases 1–8: the golden Dec 8 board from `npm run data -- --fixture`.
2. Phase 9 lands when the hub has applied HR-2/HR-3.
3. Phase 10 verifies; then the evaluator (not the builder) grades it. The branch escalates to the
   operator because it touches `lib/score.ts`, `lib/status.ts`, `lib/verdict.ts`.
