---

description: "Tasks for the evidence board (stream s3)"
---

# Tasks: Evidence Board

**Input**: Design documents from `specs/003-evidence-board/` (plan.md, spec.md, research.md, data-model.md, contracts/ui-contract.md, quickstart.md, hub-requests.md)

**Tests**: Required. Every acceptance scenario names its check (principle 10). Pure helpers are test-first (`superpowers:test-driven-development`); UI tasks use `frontend-design:frontend-design`.

**Organization**: by user story; each story is an independently testable increment on the Dec 8 fixture page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US4 from spec.md

## Path Conventions

- Worktree root: `the-naive-index-wt/s3` (branch `s3-evidence`). All paths below are relative to it.
- s3 may edit only: `components/Evidence.tsx`, `components/SignalCard.tsx`, `components/Stamp.tsx`, `components/StampLegend.tsx`, `components/Sparkline.tsx`, `components/evidence-model.ts` (HR-2), `tests/unit/evidence/**`, `tests/e2e/evidence.spec.ts`, `factory/evidence/s3-*.png` (test output) and this spec folder. Anything else goes into `hub-requests.md`.
- Previews and e2e use `PORT=3003`.

---

## Phase 1: Setup

- [ ] T001 Gate: confirm hub request HR-1 has landed on `mvp` (`grep -n "evidence:" config/site.ts` after `git rebase mvp`); if not, ask the hub and continue only with T002–T006 until it lands. Files: `config/site.ts` (read only), `specs/003-evidence-board/hub-requests.md`
- [ ] T002 [P] Create the test scaffolding: `tests/unit/evidence/` folder and `tests/e2e/evidence.spec.ts` with shared helpers (`gotoBoard(page)`, `card(page, id)` → `#card-<id>`, `flipButton(card)`, a `isMobile` guard from `testInfo.project.name`). Files: `tests/e2e/evidence.spec.ts`

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: pure view-model helpers (tests first), the shared Stamp, and the state-variant render harness.

- [ ] T003 [P] Write failing unit tests for every helper in data-model.md "Functions": `configFor` throws naming the id; `groupSignals` returns STATUS_ORDER groups with config order inside, drops empty groups and sets data-model.md `CardModel.globalIndex` (fixture: Bullish 2, Improving 3, Pending 4, Bearish 3); `tiltFor` is deterministic, within ±2.5 and in 0.5 steps (data-model.md `CardModel.tiltDeg`); `weightLabel` gives "WEIGHT 15%" / "CONTEXT ONLY" / "EVENT" (data-model.md `CardModel.weightLabel`); `formatDate("2026-12-07")` = "Dec 7" and `formatDateTimeET("2026-12-14T22:00:00Z")` = "Dec 14" (data-model.md `CardModel.asOfLabel`, `CardModel.readAtLabel`, `CardModel.expiresLabel`); `formatCountdown` gives "in 1 day, 0 h" (fomc), "in 1 day, 18 h" (cpiDate), "in 5 h", "in 12 min", "now" (data-model.md `CardModel.countdown`); `bullThreshold` gives yield10 4.5, realYield 2.0, brent 90, cpi 3.0, fedPath 0.5, breakeven10 2.0, jobs 100, human/event null (data-model.md `CardModel.threshold`); `fill` interpolates `{name}`; `allStale`. Run `npx vitest run tests/unit/evidence` and see them fail. Files: `tests/unit/evidence/evidence-model.test.ts`
- [ ] T004 [P] Write the SC-003 guardrail test over `config/signals.config.ts`: every board signal id in `data/latest.json` has a config entry; no post field contains "@"; initials are 2 letters; `where` is X or Facebook; post objects carry no photo/image field. Files: `tests/unit/evidence/guardrails.test.ts`
- [ ] T005 [P] Spike the state-variant harness in the e2e spec (research R14): a `renderVariant(page, element)` helper that calls `renderToStaticMarkup` from `react-dom/server`, reads the built stylesheet(s) from `out/_next/static/**/*.css`, and loads both via `page.setContent`. Prove it with the current `Stamp` (`status="neutral"`). If Playwright cannot transform the component imports, stop and add HR-3 (variant-fixture build) to `hub-requests.md`. Files: `tests/e2e/evidence.spec.ts`, `specs/003-evidence-board/hub-requests.md` (only on failure)
- [ ] T006 Implement `components/evidence-model.ts` (pure: no React, no I/O, no `Date.now()`; clock passed in) until T003 and T004 pass. Exports per data-model.md "Functions" plus the `CardModel` and `StatusGroup` types, building every view-model field: data-model.md `CardModel.signal`, `CardModel.config`, `CardModel.variant`, `CardModel.globalIndex`, `CardModel.tiltDeg`, `CardModel.weightLabel`, `CardModel.asOfLabel`, `CardModel.countdown` (from `board.asOf`), `CardModel.readAtLabel`, `CardModel.expiresLabel`, `CardModel.threshold`, and data-model.md `StatusGroup.heading`. Files: `components/evidence-model.ts`
- [ ] T007 Replace the I0 stamp per research R10 and contracts/ui-contract.md: keep the `status` prop, add `size` and `className`, word from `site.evidence.statusWord`, `-rotate-6`, Anton, ink border; neutral = `bg-zone-3 text-ink border-2 border-dashed border-ink`, no opacity; export `STATUS_ORDER`. Check every current importer still compiles (`grep -rn "components/Stamp" app components`). Files: `components/Stamp.tsx`

**Checkpoint**: `npm run check` green; helpers proven; harness works.

---

## Phase 3: User Story 1 - Rumor next to receipt (Priority: P1) MVP

**Goal**: every signal shows its parody post next to its receipt, grouped by status.

**Independent test**: Dec 8 fixture; every card's post and receipt fields match config and data.

### Tests for User Story 1

- [ ] T008 [US1] Add e2e tests (field and visibility checks on the desktop project; DOM counts on both projects, since mobile collapses cards until US4): US1.1 one card per signal (12), groups in order Bullish, Improving, Pending, Bearish, each with an `h3` "Bullish · 2" etc.; US1.2 each post has an initials avatar `span` (no `img` inside `#evidence`), the parody name, "Overheard on X · parody" or "Overheard on Facebook · parody", the rumor text, and `#evidence` text contains no "@" (SC-003); US1.3 each data receipt shows label (`h4`), stamp word, value, note, "▲ BULLISH IF …", "▼ BEARISH IF …", exactly one `https://` source link with the source name, and "as of <date>" (SC-001); US1.4 `spy`, `aiTrade`, `hySpread` show "READ BY A HUMAN · Dec 7", the owner's note, a "chart ↗" link ≥ 44px tall, "Good until Dec 14", and no `svg` sparkline. Files: `tests/e2e/evidence.spec.ts`

### Implementation for User Story 1

- [ ] T009 [P] [US1] Build the sparkline (research R8): props `values: number[]`, `threshold: number | null`; render nothing for fewer than 2 points; fixed `viewBox`, ink polyline, dashed ink threshold line, y-domain extended to include the threshold, `aria-hidden="true"`, token colors only (`stroke-ink` via `currentColor`). Files: `components/Sparkline.tsx`
- [ ] T010 [US1] Build the card front (research R9, R11 data path, R12 human path): `<article id="card-<id>" tabindex="-1" aria-labelledby="label-<id>" data-status data-stale>` with inline `rotate` from data-model.md `CardModel.tiltDeg`; red pin (`bg-pin`, decorative); white post card with initials avatar (`post.avatar` → `bg-<token>`), name, `site.parodyLabel`, rumor; paper receipt with dashed ink top edge, `h4#label-<id>`, `Stamp`, big value, note, BULLISH IF / BEARISH IF lines (`site.evidence.bullIf/bearIf`), `Sparkline` fed `spark` and data-model.md `CardModel.threshold`, the 44px block source row (`min-h-11`, `site.evidence.sourceRow`, as-of as plain text from data-model.md `CardModel.asOfLabel`); human variant per R12 (`site.evidence.humanReadRow` with `site.humanReadLabel`, the 44px `chartLink` + `linkGlyph` row, `goodUntil`) with data-model.md `CardModel.readAtLabel` and `CardModel.expiresLabel`. Long text wraps (`break-words`, `min-w-0`). Files: `components/SignalCard.tsx`
- [ ] T011 [US1] Replace the I0 placeholder (research R4): `"use client"`, the `h2#evidence-title` on an ink plate (Permanent Marker, paper text), `div#evidence-groups` with one `section[data-status]` per group from `groupSignals`, `h3` from `site.evidence.groupHeading`, `ul` grid `grid-cols-[repeat(auto-fill,minmax(270px,1fr))]`, keys = signal ids. Keep `Evidence({ board })`. Files: `components/Evidence.tsx`
- [ ] T012 [US1] Run `PORT=3003 npx playwright test tests/e2e/evidence.spec.ts tests/e2e/skeleton.spec.ts` and fix until US1 tests and the hub skeleton spec pass (12 articles, 12 links, axe clean). Files: `components/SignalCard.tsx`, `components/Evidence.tsx`

**Checkpoint**: US1 independently demoable.

---

## Phase 4: User Story 2 - Flip for "why it matters" (Priority: P1)

**Goal**: any card flips in place to its yellow back by pointer and keyboard; only that card changes.

**Independent test**: Playwright clicks and keys on two cards; only the target changes; `aria-expanded` updates.

### Tests for User Story 2

- [ ] T013 [US2] Add e2e tests: US2.1 click flip on `yield10` → its back region (`role=region`, name "10Y yield") is visible and `brent` is unchanged (SC-002); US2.2 focus the flip button, press Enter then Space → `aria-expanded` goes true then false on the same element, `document.activeElement` is still that button, the inactive face has the `inert` attribute and computed `visibility: hidden`, Tab from the button never lands inside the inactive face, and no element inside any card has `aria-live`; US2.3 "Flip back to receipt" returns the receipt; US2.4 with `page.emulateMedia({ reducedMotion: "reduce" })` a flip leaves `face.getAnimations()` empty and computed `transition-duration` 0s; the button's accessible name is identical in both states and the button is ≥ 44×44. Files: `tests/e2e/evidence.spec.ts`

### Implementation for User Story 2

- [ ] T014 [US2] Add the flip (research R2, data-model.md "State" `SignalCard.flipped`): faces box with front and back in one grid cell (`[grid-area:1/1]`); back `div#back-<id>[role=region][aria-labelledby=label-<id>]` on `bg-highlighter` with `site.evidence.backHeading` filled with the label and data-model.md `CardModel.weightLabel`, "Why it matters:", "Watch for:", "SOURCE <name>" as text (not a link, research R15); inactive face `inert` + `invisible` + `opacity-0`; transitions only under `motion-safe:`; one persistent `button[type=button][aria-expanded][aria-controls=back-<id>]` outside both faces, `aria-label` from `site.evidence.flipLabel`, visible text `flip`/`flipBack` with the `↻` glyph `aria-hidden`, ink background, highlighter text, `min-h-11 min-w-11`. Files: `components/SignalCard.tsx`
- [ ] T015 [US2] Run the US1 and US2 e2e tests on desktop and mobile with `PORT=3003`; check the shared focus ring is visible on the paper and yellow faces (screenshot both). Files: `components/SignalCard.tsx`

**Checkpoint**: US1 + US2 together = the P1 MVP.

---

## Phase 5: User Story 3 - Honest states (Priority: P2)

**Goal**: stale, Neutral, context and event tiles are unmistakable; the legend explains the stamps.

**Independent test**: fixture plus rendered variants containing stale, Neutral, context and event signals.

### Tests for User Story 3

- [ ] T016 [US3] Add e2e tests: US3.4 the stamp legend (`[data-testid=stamp-legend]`) precedes `#evidence-groups` in DOM order and shows BULLISH 2, IMPROVING 3, PENDING 2, BEARISH 3 (from `verdict.counts`, plan Q1 default) then "= what it means for stocks"; US3.3 `jobs` shows "CONTEXT ONLY" and no "WEIGHT"; `fomc` shows "Dec 9", "in 1 day, 0 h", its parody post and a PENDING stamp; `cpiDate` shows "Dec 10, 8:30am" and "in 1 day, 18 h"; scored backs show "WEIGHT <n>%". Variants through `renderVariant` (T005): US3.2 a Neutral card's stamp reads "NEUTRAL" with computed background `rgb(226, 217, 195)`, a 2px dashed ink border and opacity 1; US3.1 a stale card's receipt has the zone-3 background, a dashed border, "STALE · last updated Dec 4" with an icon, still shows value and source, has opacity 1 and passes axe `color-contrast`, and `factory/evidence/s3-stale.png` is written; a stale + Neutral card shows both treatments; an expired human reading (`stale: true`) gets the stale treatment; an all-stale board shows "Data delayed: showing the last known receipts". Files: `tests/e2e/evidence.spec.ts`

### Implementation for User Story 3

- [ ] T017 [P] [US3] Build the legend (research R10, contracts/ui-contract.md): `div[data-testid=stamp-legend]` on a paper plate with four `Stamp`s (bullish, improving, pending, bearish) each followed by its count, then `site.evidence.legendSuffix`. Props `{ counts: Counts }`. Files: `components/StampLegend.tsx`
- [ ] T018 [US3] Add the remaining receipt states to the card (research R11, R12): stale treatment (`bg-zone-3`, `border-2 border-dashed border-ink`, strip with `aria-hidden` `site.evidence.staleGlyph` and `site.evidence.stale` filled with data-model.md `CardModel.asOfLabel`; no opacity); event variant with the date as the big value, the countdown line (data-model.md `CardModel.countdown`) and the calendar source link; context and event weight labels (data-model.md `CardModel.weightLabel`). Files: `components/SignalCard.tsx`
- [ ] T019 [US3] Place `StampLegend` (fed `board.verdict.counts`) beside the heading and before the groups, and render the all-stale note (`allStale`, `site.evidence.allStale`) above the groups. Files: `components/Evidence.tsx`
- [ ] T020 [US3] Run the US3 e2e tests on both projects with `PORT=3003` and review `factory/evidence/s3-stale.png`. Files: `components/SignalCard.tsx`, `components/Evidence.tsx`

---

## Phase 6: User Story 4 - Mobile evidence (Priority: P2)

**Goal**: at 390px one column, 4 cards, then "Show all signals".

**Independent test**: Playwright at 390px.

### Tests for User Story 4

- [ ] T021 [US4] Add e2e tests (mobile project): US4.1 all visible cards share one left edge (single column), exactly 4 visible, `[data-testid=show-all]` reads "Show all 12 signals ↓" and is ≥ 44px tall; US4.2 activating it shows all 12, focuses the first newly shown `article` (the 5th in DOM order), `[data-testid=show-all-status]` (`role=status`) reads "Showing all 12 signals", the control reads "Show fewer", has `aria-expanded="true"` and keeps focus after "Show fewer"; group `h3`s stay visible while collapsed; `scrollWidth - innerWidth ≤ 0` before and after (SC-004). Desktop project: the control is hidden and all 12 cards are visible. Files: `tests/e2e/evidence.spec.ts`

### Implementation for User Story 4

- [ ] T022 [US4] Add the collapse (research R3, data-model.md "State" `Evidence.expanded`): cards with data-model.md `CardModel.globalIndex` ≥ `site.evidence.mobileInitial` get `max-sm:hidden` while collapsed; `button[data-testid=show-all][aria-expanded][aria-controls=evidence-groups]` with `sm:hidden min-h-11`; always-mounted `p[role=status]`; on expand a `useEffect` focuses the first newly shown article; on collapse focus stays and the status clears. Files: `components/Evidence.tsx`, `components/SignalCard.tsx` (forward the article ref / `globalIndex` class)
- [ ] T023 [US4] Run the whole evidence spec on both projects with `PORT=3003`; fix any overflow from tilted cards at 390px. Files: `components/Evidence.tsx`, `components/SignalCard.tsx`

---

## Phase 7: Polish & cross-cutting

- [ ] T024 [P] Add edge-case e2e tests: a variant with a 280-character rumor and a long note renders inside a 270px-wide card without overflow (`scrollWidth ≤ clientWidth`); card `rotate` values are identical across two page loads; a sweep finds every `a` and `button` under `#evidence` ≥ 44px tall and wide. Files: `tests/e2e/evidence.spec.ts`
- [ ] T025 [P] Token and copy audit: `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(" components/Evidence.tsx components/SignalCard.tsx components/Stamp.tsx components/StampLegend.tsx components/Sparkline.tsx` returns nothing; no user-visible string literal or glyph in those files (all copy and glyphs come from `config/`); `pin` is used only for the pin. Files: the five components above
- [ ] T026 Evidence and browser check (`superpowers:verification-before-completion`): `PORT=3003 npm run screenshot` for 1280 and 390 PNGs into `factory/evidence/`; open the static export at 1280 and 390 and confirm no horizontal scroll, readable tilts, focus ring on both faces; write the Lighthouse hand-off (desktop and mobile, Performance ≥ 90, Accessibility ≥ 95, run by the evaluator per collisions C14) into the stream's hand-off note. Files: `factory/evidence/s3-*.png`
- [ ] T027 Final verification: run `npm run check`, `PORT=3003 npm run e2e` and `npm run build`; all three must pass with zero failures before the stream is handed to the evaluator. Files: none (commands only)

---

## Dependencies & execution order

- **Phase 1** → **Phase 2** → stories. T001 (HR-1) blocks T007 and every component task that renders copy (T009 is copy-free and may start after T006).
- T003, T004 must fail before T006 (test-first). T005 is independent of T006/T007.
- **US1** (T008–T012) needs T006, T007. **US2** (T013–T015) needs T010. **US3** (T016–T020) needs T005, T010; T017 can start right after T007. **US4** (T021–T023) needs T011.
- US2, US3 and US4 touch `SignalCard.tsx`/`Evidence.tsx`, so their implementation tasks run sequentially in story order; their test tasks only edit `evidence.spec.ts`, also sequentially.
- **Polish** after all stories; T027 last.

## Parallel examples

- Phase 2: T003 (unit tests), T004 (guardrails), T005 (harness spike) together.
- US1: T009 (Sparkline) while T008 (tests) is written.
- US3: T017 (StampLegend) while T016 (tests) is written.
- Polish: T024 and T025 together.

## Implementation strategy

1. MVP = Phases 1–4 (US1 + US2, both P1): the board with receipts and working flips.
2. Add US3 (honest states), then US4 (mobile collapse); each ends with its e2e run.
3. Polish, then T027, then hand off to the evaluator (who also runs Lighthouse).
4. Commit after each green checkpoint on `s3-evidence` (`feat(s3): …`).
