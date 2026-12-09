# Implementation Plan: Scoring Engine

**Branch**: `s1-scoring` (stream s1, wave 1, from `mvp`) | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-scoring-engine/spec.md`

## Summary

Turn one set of readings (FRED-derived readings, human readings, release dates, a clock) into the
PRD §7 board: per-signal score and status, the 0–100 index, the zone, the next-quarter verdict with
its reason, and the history-derived fields. The math lives in pure `lib/` modules with the clock
injected and integer basis-point arithmetic. Every threshold, label and copy line lives in
`config/`. `npm run data -- --fixture` reads `data/fixtures/dec8/`, builds the board and writes
`latest.json` (default `data/`, `--out <dir>` for tests). The golden test asserts the output equals
the I0 `data/latest.json` byte for byte.

Key decisions (details in [research.md](./research.md)):

- `spark` comes from the reading (the last 5 observations of the series), not from history:
  `HistoryEntry` holds no values by contract (004 FR-005), and the I0 fixture's monthly sparks are
  observation series (R2).
- The Improving "bull line" is derived from config: the union of the score ≥ +1 bands, or the
  threshold of the +1 rule's condition on the first input. No new config field (R3).
- `nextRefresh` is an input from the scheduler (004), not computed here (R6).
- `latest.events` is the next occurrence of each event id that a tile depends on (`fomc`, `cpi`);
  `jobs` has no dependent tile and is not listed (R7).
- Schema additions (readings input, config file schemas, empty-state nullability) go through
  [hub-requests.md](./hub-requests.md); no hub-owned file is edited.

## Technical Context

**Language/Version**: TypeScript 5.9.3 (strict), Node 24 LTS

**Primary Dependencies**: zod 4.6.7 (validation), `Intl.DateTimeFormat` with `America/New_York`
for dates (no timezone library needed, R5); `tsx` 4.23.15 runs the data script. No new packages.

**Storage**: JSON files: inputs in `data/fixtures/dec8/*.json`; output `latest.json`

**Testing**: Vitest 5.1.2, tests in `tests/unit/scoring/` (hub `vitest.config.mts`)

**Target Platform**: Node CLI (`npm run data`) and the static Next.js build that reads its output

**Project Type**: Pure library (`lib/`) plus one CLI script (`scripts/build-data.ts`)

**Performance Goals**: Building the board from stored readings < 1 s, no network (SC-004)

**Constraints**: `lib/` pure (no I/O, no `Date.now()`, no argless `new Date()`); integer
basis-point index math; byte-identical output for the same inputs (SC-005); fixture-mode tests
write only to a temp directory

**Scale/Scope**: 12 signals, 2 history entries in the fixture, one board per run

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Principle | Result | How this plan satisfies it |
|---|---|---|---|
| 1 | One-Weekend Scope | Pass | 10 FRs. Visible result is pipeline output (`latest.json`). No v1.1 work: the override badge UI stays deferred; only the override data is emitted |
| 2 | Receipts, Not Vibes | Pass | Every board signal carries `source` and `asOf`. Daily staleness by US trading days from `config/holidays.json`; monthly staleness by the release calendar; human readings stale at `readAt` + 7 days with `source.kind = "human"`, chart link and read date. Never-read signals are flagged stale (HR-2 makes their empty receipt honest instead of inventing dates) |
| 3 | Configuration, Not Code | Pass | Bands, rules, weights, `minMove`, `affectedBy` stay in `config/signals.config.ts` (already correct; unchanged). Verdict thresholds and labels, reason template, number words, event copy, trend notes and windows go in a new `config/scoring.ts`. Weights-sum, band-coverage and catch-all checks are unit tests (FR-008). Overrides honour `expiresAt` and are emitted with `setAt` |
| 4 | Pure, Test-First Math | Pass | `lib/score.ts`, `status.ts`, `verdict.ts`, `calendar.ts`, `history.ts`, `board.ts` take the clock as a parameter. Tasks put every test before its implementation and require seeing it fail. Dec 8 golden test is permanent and byte-for-byte. Status and verdict order follow PRD §6. Index uses the PRD formula in integer bp with half-up |
| 5 | Static and Zero-Cost | Pass | No network, server or service. Output is JSON consumed by the static build |
| 6 | Idempotent, Fail Loud, Serve Stale | Pass | Pure build + stable key order + `JSON.stringify(_, null, 2) + "\n"` gives byte-identical output (SC-005 test). Output validated with `Latest` before writing; invalid input or board exits non-zero and writes nothing. A missing reading scores 0 and is marked stale; its weight still counts |
| 7 | Parody and Honesty Guardrails | N/A | No posts or UI are added; existing config copy untouched. Human notes are passed through as validated by `HumanReading` (no copied figures for `hySpread`) |
| 8 | Accessible Corkboard | N/A | No UI in this slice |
| 9 | PRD Over Pixels | Pass | Signal ids, stamps (5 only) and zones follow PRD §4–§6; design files not consulted for rules |
| 10 | Verification and Branch-Scoped Git | Pass | Every acceptance scenario is `check: unit`; final task runs `npm run check`, `npm run e2e`, `npm run build`; evaluator is separate. Commits only on `s1-scoring`. Escalate paths touched: `lib/score.ts`, `lib/status.ts`, `lib/verdict.ts` (expected: operator review) |
| — | Technology & Constraints | Pass | Vitest, zod, Node 24, no new dependency, exact pins untouched |
| — | Left Out | Pass | No database, chart library, AI blurbs, monetization |

**Post-design re-check (after Phase 1)**: unchanged, all Pass/N/A. The design adds one config file
(`config/scoring.ts`, principle 3) and keeps all schema changes in hub requests (C2).

## Project Structure

### Documentation (this feature)

```text
specs/001-scoring-engine/
├── plan.md            # This file
├── research.md        # Phase 0 decisions R1–R12
├── data-model.md      # Inputs, config, outputs, derivations
├── quickstart.md      # How to validate
├── contracts/
│   ├── engine-api.md  # lib/ function signatures (consumed by 004)
│   └── data-cli.md    # npm run data -- --fixture
├── hub-requests.md    # HR-1..HR-5 (hub-owned changes)
└── tasks.md           # /speckit-tasks output
```

### Source Code (repository root)

```text
lib/
├── calendar.ts      # NY dates, trading days, 48h window, staleness, quarter, date copy (s1)
├── score.ts         # band/rule scoring, bull region, index, zone, config checks (s1, escalate)
├── status.ts        # Pending window, Improving test, first-match status (s1, escalate)
├── verdict.ts       # counts, first-match verdict, reason text (s1, escalate)
├── history.ts       # delta1d, trend20d, lastFlip, toHistoryEntry (s1, new)
└── board.ts         # buildBoard(input, config) → Latest; overrides (s1, new)
config/
├── scoring.ts       # NEW: verdict table, labels, reason copy, event copy, windows (s1 via HR-4)
├── events.2026-2027.json   # add verified 2027 FOMC dates (s1)
├── holidays.json    # unchanged unless a test finds an error (s1)
└── signals.config.ts / overrides.json   # unchanged (escalate paths; not touched)
scripts/
└── build-data.ts    # NEW: fixture mode CLI (s1); live mode added later by 004
data/fixtures/dec8/
├── readings.json    # clock, FRED/context readings, release dates
├── human.json       # spy +1 flat, aiTrade −1 away, hySpread 0 toward
├── history.json     # Nov 9 (index 39) and Dec 5 boards
└── overrides.json   # empty, so the golden run ignores live overrides
tests/unit/scoring/
├── calendar.test.ts  score.test.ts  status.test.ts  verdict.test.ts
├── history.test.ts   board.test.ts  config.test.ts
├── golden.test.ts    # replaces the I0 todos; byte-for-byte Dec 8
└── data-cli.test.ts  # spawns the script into a temp dir
```

**Structure Decision**: Single project. Pure modules in `lib/`, one CLI in `scripts/`, data
fixtures in `data/fixtures/dec8/`. Matches PRD §9 and collisions.md §2 (s1 row).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Diff likely exceeds `maxDiffLines` (800): ~650 lines of `lib/`+script+config+fixtures and ~500 lines of tests, plus these docs | The engine is one vertical slice; the golden test needs every module | Splitting into two branches leaves a half-built board that cannot pass the golden test. The branch escalates to the operator anyway because it touches `lib/score.ts`, `status.ts`, `verdict.ts` |
| New config file `config/scoring.ts` (not in collisions.md §2) | Verdict thresholds/labels, reason copy and event copy must live in config (principle 3); `signals.config.ts` is per-signal and an escalate path | Putting them in `lib/` breaks principle 3; adding them to `signals.config.ts` mixes board-level copy into per-signal config and widens an escalated diff. Ownership registered via HR-4 |
| `spark` taken from the reading's recent observations, not from board history (spec FR-007 and the 2026-12-09 clarification say "from history") | `HistoryEntry` holds no values by the hub contract and by 004 FR-005 (licensing), and the I0 fixture's CPI/jobs/Brent sparks are observation series that must be reproduced byte for byte | Adding values to history contradicts 004's licensing rule and changes the hub contract; per-board sparks cannot reproduce the fixture. Spec wording fix requested in HR-5 |
| Improving bull line derived from the bands/rules instead of explicit `improvingInput` + `bullLine` config fields (spec Clarifications) | Same result for every Dec 8 signal (research R3) with no schema change; retuning a band moves the line automatically | Explicit fields need a hub schema change and duplicate what the bands state, so they can drift. HR-5 records the choice; the hub can still add explicit fields later without an engine API change |
