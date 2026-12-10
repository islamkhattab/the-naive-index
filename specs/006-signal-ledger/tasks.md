---

description: "Tasks for the signal ledger and evidence order (stream s6)"
---

# Tasks: Signal ledger and evidence order

**Input**: Design documents from `specs/006-signal-ledger/` (plan.md, spec.md, research.md, data-model.md, contracts/ui-contract.md, quickstart.md, hub-requests.md)

**Tests**: Required. Every acceptance scenario names its check (principle 10). Pure helpers are test-first (`superpowers:test-driven-development`); UI tasks use `frontend-design:frontend-design` within the existing paper, receipt and stamp patterns (research R12); finish with `superpowers:verification-before-completion`.

**Organization**: by user story; each story is an independently testable increment on the Dec 8 fixture page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US3 from spec.md

## Path Conventions

- Worktree branch `s6-ledger`. All paths are repo-relative.
- s6 may edit only: `components/Evidence.tsx`, `components/evidence-model.ts`, `components/Checklist.tsx`, `components/ChecklistMathLink.tsx`, `components/checklist-model.ts`, `components/OutroSection.tsx`, `components/HowItMoves.tsx`, `tests/unit/ledger/**`, `tests/e2e/ledger.spec.ts`, the default-order assertions in `tests/e2e/evidence.spec.ts` (HR-4), `factory/evidence/s6-*.png` (test output) and this spec folder. Hub files and s4/s5 files are never edited; needs go into `hub-requests.md`.
- Previews and e2e use `PORT=3006`.

## Acceptance scenario → task map

| Scenario | Check | Test task | Build task |
|---|---|---|---|
| US1-1 default "By weight", order, ties, weight-0 last | e2e (+ unit for the rule) | T008 (T003) | T006, T009 |
| US1-2 "By trend" by click, Enter, Space; pressed states | e2e | T008 | T009 |
| US1-3 flipped card kept, focus on toggle, nothing else changes | e2e | T008 | T009 |
| US1-4 390px: 4 heaviest first, Show all; trend keeps spec 003 | e2e | T008, T010 | T009 |
| US1-5 real buttons, `aria-pressed`, 44px, keyboard, focus ring, words | e2e (+ axe) | T008 | T009 |
| US2-1 10 rows, weight order, label/summary/weight/value+as-of/stamp | unit (+ e2e render) | T004, T012 | T007, T013 |
| US2-2 total 100%, weights from config, sum ≠ 100% fails the build | unit | T004 | T007 |
| US2-3 stale row marked with the word "stale" | unit | T004 | T007, T013 |
| US2-4 390px two-line rows, no horizontal scroll (also 320) | e2e | T012 | T013 |
| US2-5 after evidence, directly before outro, announced heading | e2e | T012 | T014 |
| US3-1 four math lines, in order, from config | unit | T004, T005 | T007, T013 |
| US3-2 link → heading focused, not under the sticky bar at 390 | e2e | T016 | T017, T018 |
| US3-3 reduced motion: instant jump | e2e | T016 | T017 |
| SC-001 3 heaviest first at both widths | e2e | T008 | T009 |
| SC-004 Lighthouse mobile Perf ≥ 90, A11y ≥ 95; no h-scroll 320/390/1280 | lighthouse (evaluator) + e2e | T012, T021 | — |
| Edge: never-read row, long text at 320, Show all in weight mode, no JS | unit + e2e | T004, T008, T012 | T007, T009, T013 |

---

## Phase 1: Setup

- [ ] T001 Gate: `git rebase mvp`, then confirm HR-1, HR-2 and HR-3 are **Done** (`grep -n "summary" lib/schema.ts config/signals.config.ts`, `grep -n "ledger:" config/site.ts`, `grep -n "OutroSection board" app/page.tsx`). If any is missing, ask the hub and do only T002–T005 until it lands. Files: `lib/schema.ts`, `config/signals.config.ts`, `config/site.ts`, `app/page.tsx` (all read only), `specs/006-signal-ledger/hub-requests.md`
- [ ] T002 [P] Create the test scaffolding: folder `tests/unit/ledger/`, and `tests/e2e/ledger.spec.ts` with helpers `gotoBoard(page)` (waits for 12 `#evidence article`), `isMobile(info)`, `noHorizontalScroll(page)` (`scrollWidth <= clientWidth` on `documentElement`), and `cardOrder(page)` (ids of `#evidence-groups article` in DOM order, visible only when asked). Files: `tests/e2e/ledger.spec.ts`

---

## Phase 2: Foundational (tests first, then the pure helpers)

**Purpose**: the one ordering rule and the checklist view model that every story uses. No UI yet.

- [ ] T003 [P] Write failing unit tests for `compareByWeight` and `orderByWeight` (data-model.md `Evidence view`, research R2): Dec 8 order is fedPath, cpi, spy, yield10, breakeven10, realYield, brent, aiTrade, hySpread, jobs, fomc, cpiDate; ties keep config order (swap two equal-weight configs in a copy and see the order follow); every weight-0 tile is after every weighted one; `CardModel.globalIndex` (data-model.md) runs 0..11 in weight order, so the first 4 are fedPath, cpi, spy, yield10; `groupSignals` output is unchanged (spot-check against the spec 003 expectation Bullish 2 / Improving 3 / Pending 4 / Bearish 3). Run `npx vitest run tests/unit/ledger/order.test.ts` and see them fail. Files: `tests/unit/ledger/order.test.ts`
- [ ] T004 [P] Write failing unit tests for `checklistModel` (contracts/ui-contract.md "Pure model API"), using the Dec 8 board and copies of it:
  - US2-1: 10 rows (no `fomc`, no `cpiDate`), weight order; each row has data-model.md `ChecklistRow.label`, `ChecklistRow.summary`, `ChecklistRow.weightLabel` ("15%" … "5%", `site.ledger.contextOnly` for `jobs`), `ChecklistRow.valueLabel` (board `display`), `ChecklistRow.asOfLabel` ("as of Dec 5" style via `site.evidence.asOf`), `ChecklistRow.sourceUrl` and `ChecklistRow.sourceName` (board source), `ChecklistRow.status`.
  - US2-2: `ChecklistModel.totalLabel` is "100%"; changing one scored `weightBp` in a config copy (sum 9900) makes `checklistModel` throw with a message naming the sum; a config id missing from the board throws naming the id.
  - US2-3: a copy with `stale: true` on `cpi` gives `ChecklistRow.stale` true and `ChecklistRow.unread` false.
  - Edge never-read: a copy with `spy` at `asOf: null`, `source.url: null`, `status: "neutral"` gives `ChecklistRow.unread` true, `ChecklistRow.stale` false, `ChecklistRow.valueLabel` = `site.evidence.notReadYet`, `ChecklistRow.asOfLabel` null, `ChecklistRow.sourceUrl` null, weight still "15%", and `ChecklistModel.showNeverReadNote` true (false on the Dec 8 board).
  - US3-1: `ChecklistModel.mathLines` has 4 entries in config order, and line 4 contains "2" from `config/scoring.ts` `scoring.staleTradingDays` (and follows a changed value in a copied context).
  - Guards: a row whose `summary` is missing or 81 characters throws (data-model.md `ChecklistRow.summary`); `mathLines` of length 3 throws.
  Run `npx vitest run tests/unit/ledger/checklist-model.test.ts` and see them fail. Files: `tests/unit/ledger/checklist-model.test.ts`
- [ ] T005 [P] Write the config contract test: `SignalConfig.array().parse(signals)` passes; every non-event config has a `summary` of 1–80 characters (data-model.md `ChecklistRow.summary`); no summary contains "@"; `site.ledger.mathLines` has exactly 4 strings and the 4th contains `{days}`; every `site.ledger` key named in contracts/ui-contract.md exists and is non-empty. Files: `tests/unit/ledger/config.test.ts`
- [ ] T006 Implement in `components/evidence-model.ts`: extract the per-card builder from `groupSignals` into an internal `toCard(s, config, globalIndex, ctx)`; add `compareByWeight(configs)` and `orderByWeight(signals, configs, ctx): CardModel[]` (research R2); keep `groupSignals`' signature and output byte-identical. Run `npx vitest run tests/unit/ledger/order.test.ts tests/unit/evidence` until green. Files: `components/evidence-model.ts`
- [ ] T007 Implement `components/checklist-model.ts`: `checklistModel(board, configs, { copy: site.ledger, evidenceCopy: site.evidence, staleTradingDays })` returning data-model.md `ChecklistModel` (`ChecklistModel.rows`, `ChecklistModel.totalLabel`, `ChecklistModel.showNeverReadNote`, `ChecklistModel.mathLines`) whose rows carry data-model.md `ChecklistRow.id`, `ChecklistRow.label`, `ChecklistRow.summary`, `ChecklistRow.weightLabel`, `ChecklistRow.valueLabel`, `ChecklistRow.asOfLabel`, `ChecklistRow.sourceUrl`, `ChecklistRow.sourceName`, `ChecklistRow.status`, `ChecklistRow.unread` and `ChecklistRow.stale` exactly as defined there, rows sorted with `compareByWeight`, using `fill` and `formatDate` from `evidence-model.ts`, and throwing on every guard listed in data-model.md "Validation" (research R6, R7, R10, R11). No React, no I/O, no clock. Run `npx vitest run tests/unit/ledger` until green. Files: `components/checklist-model.ts`

**Checkpoint**: `npm test` green, including `tests/unit/evidence/**` and the Dec 8 golden test.

---

## Phase 3: User Story 1 - Read the evidence by importance (P1) 🎯 MVP

**Goal**: "By weight" by default, a working "By trend" toggle, nothing else changes on a switch.

**Independent Test**: load the Dec 8 page at 1280 and 390; check the default order, toggle to "By trend" and back, with a card flipped.

- [ ] T008 [US1] Write the US1 e2e tests in `tests/e2e/ledger.spec.ts` (contracts/ui-contract.md "Evidence order toggle"), and see them fail:
  - US1-1 / SC-001: on load `order-weight` has `aria-pressed="true"`, `order-trend` "false", `#evidence-groups[data-order=weight]`, no `h3` inside it, and `cardOrder` equals the T003 order; at both widths the first 3 visible cards are fedPath, cpi, spy.
  - US1-2: activate `order-trend` by click; back to weight with Enter; to trend again with Space; each time the pressed states swap and, in trend, the `#evidence-groups h3` texts are "Bullish · 2", "Improving · 3", "Pending · 4", "Bearish · 3" with cards in spec 003 order.
  - US1-3: flip `#card-cpi`, focus `order-trend`, press Enter; `#card-cpi` flip button still `aria-expanded="true"`, every other flip button "false", `document.activeElement` is `order-trend`; switch back and check again.
  - US1-4 (mobile only): 4 visible cards are fedPath, cpi, spy, yield10; "Show all" reveals 12 and focuses the 5th (breakeven10); "Show fewer" hides again; switching to trend keeps the expanded state and shows the spec 003 grouping.
  - US1-5: both buttons are `button` elements with `aria-pressed`, bounding boxes ≥ 44×44, reachable by Tab from the legend, `:focus-visible` outline width ≥ 3px; the accessible names are exactly `site.ledger.byWeight` / `site.ledger.byTrend`; the group has `role=group` and `aria-label` `site.ledger.orderLabel`; axe on `#evidence` has no violations in both modes.
  - Edge no JS: a context with `javaScriptEnabled: false` shows weight order and both buttons `disabled`.
  Files: `tests/e2e/ledger.spec.ts`
- [ ] T009 [US1] Build the toggle in `components/Evidence.tsx` per plan.md "Design notes" and research R1, R3, R4: `mode` state typed as data-model.md `OrderMode` (initial "weight", never stored), `ready` set in `useEffect`, the `role=group` toggle after the legend and the all-stale note, `#evidence-groups` as one keyed `div` grid with `data-order`, card wrappers keyed by id with the existing `max-sm:hidden` rule from `CardModel.globalIndex` (data-model.md), trend-mode `h3` headings keyed `h-<status>` spanning all columns, `firstHiddenId` over the active flat list. Copy only from `site.ledger` and `site.evidence`; tokens only. Files: `components/Evidence.tsx`
- [ ] T010 [US1] Update the spec 003 e2e assertions that encode the old default (research R13, HR-4): in "one card per signal, grouped in status order" and in "one column, four cards, Show all" (the `#evidence-groups h3` count and visibility lines), click `[data-testid=order-trend]` first. Change nothing else in the file. Files: `tests/e2e/evidence.spec.ts`
- [ ] T011 [US1] Run `PORT=3006 npm run e2e -- tests/e2e/ledger.spec.ts tests/e2e/evidence.spec.ts` (desktop and mobile) until the US1 tests and every spec 003 test pass. Files: none (verification)

**Checkpoint**: US1 works on its own; the checklist is not needed for it.

---

## Phase 4: User Story 2 - See the whole checklist on one receipt (P1)

**Goal**: the receipt strip between the evidence and "Who pinned all this?".

**Independent Test**: render the Dec 8 page; read the rows against config and the board; check 390 and 320.

- [ ] T012 [US2] Write the US2 e2e tests in `tests/e2e/ledger.spec.ts` (contracts/ui-contract.md "Checklist"), and see them fail:
  - US2-1 render: 10 `checklist-row` in T003 order (minus fomc, cpiDate); each has the five `data-cell`s; the `value` cell of a FRED row holds a visible link whose text contains the board `source.name` (e.g. "FRED DGS10", FRED attribution, principle 2) with `target=_blank`, `rel` containing `noopener`, `href` = the board `source.url`, height ≥ 44px; `jobs` weight reads `site.ledger.contextOnly`; each stamp cell has a `[data-stamp]` with its word.
  - US2-2 render: `checklist-total` contains `site.ledger.totalLabel` and "100%"; no `never-read-note` on the Dec 8 board.
  - US2-4: at 390 and at 320 (`page.setViewportSize`), each row's label cell and stamp cell share a top (±4px), the value cell is below them, and `noHorizontalScroll` holds; also at 1280.
  - US2-5: `#checklist` top is below `#evidence` bottom, and the next section sibling after `#checklist` contains `#outro-title`; `getByRole("heading", { name: site.ledger.heading, level: 2 })` exists; the section is a `region` named by it.
  - Edge long text: render `Checklist` through the spec 003 `renderVariant` pattern (copy the helper locally, do not import across spec files) with a 120-character label and an 80-character summary at width 288; no cell overflows its row.
  - Stale and never-read render: through the same harness, a `stale: true` row shows `site.ledger.stale` text and `data-stale="true"`; an `asOf: null`, `url: null` row shows `site.evidence.notReadYet`, no link, a Neutral stamp with its word, and the `never-read-note`.
  - axe on `#checklist` has no violations at both widths.
  Files: `tests/e2e/ledger.spec.ts`
- [ ] T013 [US2] Build `components/Checklist.tsx` (server component) from `checklistModel` per plan.md "Design notes" and research R5, R7, R12: `section#checklist` with `h2#checklist-title`, the paper receipt with pin dot and ink shadow, the `aria-hidden` desktop column header from `site.ledger.columns`, an `ol` of rows (`data-testid`, `data-id`, `data-stale`, `data-unread`, five `data-cell`s, value text, as-of, and a visible source link rendered with `fill(site.evidence.sourceRow, { source: ChecklistRow.sourceName })` to data-model.md `ChecklistRow.sourceUrl`, `min-h-11`, `target=_blank rel=noopener noreferrer`; no link when `ChecklistRow.sourceUrl` is null), stale rows with `bg-zone-3`, dashed border, `aria-hidden` `site.evidence.staleGlyph` and the `site.ledger.stale` word, the total row with the conditional never-read note, and the footer `h3#math-title` (`tabIndex={-1}`, `scroll-mt-16`) with `ol[data-testid=math-lines]`. Two-line rows below `sm`, `min-w-0 break-words` on every cell. Tokens only; red only for the pin dot. Files: `components/Checklist.tsx`
- [ ] T014 [US2] Render the checklist in the outro slot: `OutroSection({ board })` returns `<Checklist board={board} />` then `<Outro />` (the `board` prop arrives with HR-3). Files: `components/OutroSection.tsx`
- [ ] T015 [US2] Run `PORT=3006 npm run e2e -- tests/e2e/ledger.spec.ts tests/e2e/hero.spec.ts` until the US2 tests and the s2 section-order test (TA7) pass. Files: none (verification)

**Checkpoint**: US1 and US2 both work independently.

---

## Phase 5: User Story 3 - The math at a glance, one click from the gauge (P2)

**Goal**: "Read the full math" in "How the needle moves" jumps to and focuses the footer heading.

**Independent Test**: click the link at both widths; check the target, focus and the four lines.

- [ ] T016 [US3] Write the US3 e2e tests in `tests/e2e/ledger.spec.ts` (contracts/ui-contract.md "Link"), and see them fail:
  - US3-1 render: `[data-testid=math-lines] > li` texts equal `site.ledger.mathLines` with `{days}` filled from `config/scoring.ts`, in order.
  - US3-2: at both widths, activate `read-full-math` by click and, separately, by keyboard Enter; then `document.activeElement.id === "math-title"`, `location.hash === "#math-title"`, and at 390 the heading's `getBoundingClientRect().top` is ≥ the sticky bar's bottom and within the viewport; the link's height is ≥ 44px and it sits inside `section[aria-labelledby=how-title]`.
  - US3-3: with `page.emulateMedia({ reducedMotion: "reduce" })`, read `window.scrollY` in the same task right after the click (via `page.evaluate` that clicks and reads synchronously) and expect it to already equal its settled value 300 ms later; computed `scroll-behavior` on `html` is `auto`.
  - Edge no JS: with JavaScript disabled the link is a plain `a[href="#math-title"]` and following it scrolls the heading into view.
  Files: `tests/e2e/ledger.spec.ts`
- [ ] T017 [US3] Build `components/ChecklistMathLink.tsx` (`"use client"`) per research R8: `<a href="#math-title" data-testid="read-full-math">` with `site.ledger.readFullMath`, `min-h-11 inline-flex`, `font-display` underline; on click `preventDefault`, `scrollIntoView({ block: "start" })` (instant), `focus({ preventScroll: true })`, `history.replaceState(null, "", "#math-title")`; falls back to the plain hash when the target is missing. Files: `components/ChecklistMathLink.tsx`
- [ ] T018 [US3] Render `<ChecklistMathLink />` after the `ol` in `components/HowItMoves.tsx`, inside the lined note, without changing its existing lines or classes. Files: `components/HowItMoves.tsx`

**Checkpoint**: all three stories work; `npx vitest run tests/unit/ledger` and the ledger e2e file are green.

---

## Phase 6: Polish and cross-cutting

- [ ] T019 [P] Tokens and copy guard: add a unit test that reads `components/Checklist.tsx`, `components/ChecklistMathLink.tsx` and `components/Evidence.tsx` and fails on any hex colour (`/#[0-9a-fA-F]{3,8}\b/`), any `bg-pin`/`text-pin`/`border-pin` other than the one pin dot in `Checklist.tsx`, and any hard-coded JSX text child containing letters (text between `>` and `<` outside `{…}`; class strings are not checked), since copy must come from config. Files: `tests/unit/ledger/guardrails.test.ts`
- [ ] T020 [P] Screenshots for the evaluator: in `tests/e2e/ledger.spec.ts`, a test tagged for the desktop and mobile projects writes `factory/evidence/s6-evidence-weight-<project>.png`, `s6-evidence-trend-<project>.png` and `s6-checklist-<project>.png` (element screenshots of `#evidence` and `#checklist`). Files: `tests/e2e/ledger.spec.ts`, `factory/evidence/s6-*.png`
- [ ] T021 Write the evaluator hand-off: the scenario → test map above with test names, the PORT, and the SC-004 Lighthouse step the evaluator must run itself (mobile, Performance ≥ 90, Accessibility ≥ 95, on the built `out/`), plus the 320/390/1280 no-scroll checks. Files: `specs/006-signal-ledger/evaluator-handoff.md`
- [ ] T022 Final gate: run `npm run check`, then `npm run e2e`, then `npm run build`; all three must pass with the Dec 8 golden test green and no edits to hub, s4 or s5 files (`git diff --stat mvp... -- lib/ config/ app/ scripts/ .github/ cards/ components/ShareSheet.tsx` is empty). Commit on `s6-ledger`; never push. Files: none (verification)

---

## Dependencies and execution order

- **Phase 1** → **Phase 2** → stories. T001 blocks T006+ (HR-1, HR-2) and T014 (HR-3).
- In Phase 2, T003, T004, T005 run in parallel; T006 needs T003; T007 needs T004 and T006 (it imports `compareByWeight`).
- **US1** (T008–T011) needs T006. **US2** (T012–T015) needs T007. **US3** (T016–T018) needs T013 (the `#math-title` target). US1 and US2 can run in parallel after Phase 2.
- **Polish** after the stories; T022 last.

## Parallel examples

- Phase 2: T003, T004, T005 together (three test files).
- After Phase 2: T008–T011 (Evidence) alongside T012–T014 (Checklist); they share only `tests/e2e/ledger.spec.ts`, so keep their tests in separate `test.describe` blocks and commit in turn.
- Polish: T019 and T020 together.

## Implementation strategy

1. MVP: Phases 1–3 (the weight order and toggle) are shippable alone.
2. Add US2 (the checklist), then US3 (the link), checking each story's independent test.
3. Polish, hand-off, full gate; the evaluator grades, not the builder.
