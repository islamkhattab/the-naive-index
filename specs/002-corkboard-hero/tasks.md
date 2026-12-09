---
description: "Task list for 002 Corkboard Hero (stream s2)"
---

# Tasks: Corkboard Hero

**Input**: Design documents from `specs/002-corkboard-hero/` (plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md, hub-requests.md)

**Tests**: Required.
- Constitution principle 4 says `lib/` rules are written test-first.
- Principle 10 says every acceptance scenario names its check. Each story phase writes its tests before the implementation, and those tests must fail first.

**Organization**: Grouped by user story.
- Phase order: US1 (P1), US2 (P1), US3 (P2), then US4 (P1).
- US4 goes last, despite its priority, because it verifies the whole page (sticky bar, overflow at 320/390/768, 44px, motion, axe), so it needs every section in place.

**Working rules for every task**:
- Work in `/Users/islamkhattab/Documents/projects/the-naive-index-wt/s2` on `s2-hero`.
- Preview on `PORT=3002`.
- Never edit hub-owned files or `components/Stamp.tsx`. Hub changes go into `hub-requests.md`.
- Skills:
  - `superpowers:test-driven-development` for `lib/hero.ts`;
  - `frontend-design:frontend-design` for UI tasks;
  - `superpowers:verification-before-completion` before claiming any phase done.
- Colors come only from Tailwind theme utilities or `config/tokens.ts`. No hex values.
- Copy comes only from `board`, `config/site.ts` or `config/zones.ts`.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

**Purpose**: Sync with the integration branch and the hub, and lay down shared test helpers.

- [ ] T001 Rebase `s2-hero` on `mvp`. Record in `specs/002-corkboard-hero/hub-requests.md` (new "Status" column) which of HR-01…HR-07 have landed. Note whether `s1-scoring` (real `isWithinEventWindow` in `lib/calendar.ts`) and `s3-evidence` (`components/Stamp.tsx`) are merged. Files: `specs/002-corkboard-hero/hub-requests.md`
- [ ] T002 [P] Create the shared test helper `tests/unit/hero/fixtures.ts`:
  - `dec8()` returns a deep clone of `data/latest.json` parsed by `Latest`;
  - `withIndex(board, n)` sets `index` and the matching `zone` via `zoneForIndex`;
  - `withEvents(board, events)`;
  - `withVerdict(board, patch)`.
  The helper is not a `*.test.ts` file. Files: `tests/unit/hero/fixtures.ts`

---

## Phase 2: Foundational (blocks all stories)

**Purpose**: The pure display helpers every section uses, written test-first (data-model.md "Derived values").

**⚠️ CRITICAL**: No component work starts before T004 is green and T006 confirms HR-02 and HR-03.

- [ ] T003 Write the failing unit tests in `tests/unit/hero/hero.test.ts` for every helper in data-model.md "Derived values". Copy objects are passed inline so the tests don't wait for HR-03.
  - `needleAngle`: 0→0, 45→81, 100→180; −5→0 and 120→180 (clamped).
  - `zoneById`: throws on an unknown id.
  - `zoneForIndex`: boundaries 19/20, 39/40, 59/60, 79/80; 0 and 100.
  - `fill`: throws on a missing key.
  - `quarterLabel`: "2027Q1" → "Q1 2027".
  - `formatEt`, all four styles on the Dec 8 instants ("2:00 PM", "4:00 PM", "Dec 9", "Dec 10, 8:30am", "DEC 8"), plus one July (EDT) instant.
  - `chipText`, Dec 8: "UPDATED 2:00 PM ET · NEXT DROP 4:00 PM"; now = `nextRefresh` + 1 min → "… NEXT DROP SOON"; now = `nextRefresh` exactly → the time.
  - `verdictHeading` → "Q1 2027 VERDICT · DEC 8".
  - `nextEvent`: earliest `at ≥ asOf`, any tier; `null` when there is none.
  - `tapeEvents` with an injected predicate: tier 2 excluded, sorted by `at`, empty when the predicate is false.
  - `tapeText` → "Fed decision Dec 9 · CPI Dec 10, 8:30am · Do not trade the headline", and `null` for `[]`.
  - `playbookLine`, with and without a next event.
  - Run `npm test`: all fail ("not implemented" / module missing).
  - Files: `tests/unit/hero/hero.test.ts`
- [ ] T004 Implement `lib/hero.ts` until T003 passes, following data-model.md "Derived values". Rules:
  - Pure: no I/O, no `Date.now()`, no zero-argument `new Date()`.
  - The clock and the window predicate are parameters.
  - `Intl.DateTimeFormat` with `timeZone: "America/New_York"` (research R3).
  - Files: `lib/hero.ts`
- [ ] T005 [P] Write `tests/unit/hero/zones.test.ts`:
  - `config/zones.ts` covers 0–100 contiguously with no overlap;
  - every `ZoneId` has exactly one zone;
  - each zone's `color` is one of `zone-1…5`.
  (The test that every zone has a pose is added in T013.) Files: `tests/unit/hero/zones.test.ts`
- [ ] T006 Checkpoint: confirm `config/tokens.ts` (HR-02, with its parity test) and the HR-03 fields in `config/site.ts` are on `mvp`, then rebase. If they are missing, stop the component phases and tell the hub. Files: `specs/002-corkboard-hero/hub-requests.md` (status column)

**Checkpoint**: `npm run check` is green with the helpers. Story work can start.

---

## Phase 3: User Story 1 - Read today's vibe in five seconds (P1) 🎯 MVP

**Goal**: The header (title, tagline, chip, Share button), the Patience-o-Meter with the needle, number, zone and playbook, the mascot polaroid and the verdict sticky, all from the Dec 8 board.

**Independent Test**: Build, then run `hero.spec.ts` "header chip", "gauge", "verdict", "share" and "above the fold" at 1280 and 390. Run `satori.test.ts` and `svg-safety.test.ts`.

### Tests for User Story 1 (write first, see them fail)

- [ ] T007 [P] [US1] Write `tests/unit/hero/svg-safety.test.ts` per contracts/svg-art.md "Shared rules". It renders `Gauge` at 0, 45 and 100 (without `needleClassName`) and each of the five poses via `renderToStaticMarkup(createElement(...))`, and asserts:
  - only allowed tags;
  - no forbidden attributes, tags or `var(`;
  - every `fill`/`stroke` is in `Object.values(colors)` from `config/tokens.ts`, or is `none`/`transparent`;
  - each pose's markup is ≤ 15 360 bytes;
  - `role="img"` and `aria-label` are on the Gauge `<svg>`.
  Files: `tests/unit/hero/svg-safety.test.ts`
- [ ] T008 [P] [US1] Write `tests/unit/hero/satori.test.ts`:
  - load `node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf` as the layout font;
  - render `Gauge` (index 45) and the five poses with `satori`, then `@resvg/resvg-js`;
  - assert each PNG buffer is longer than 1 KB;
  - when `process.env.EVIDENCE === "1"`, write `factory/evidence/s2/poses/pose-{10,30,50,70,90}.png` and `gauge-45.png` (SC-004).
  Files: `tests/unit/hero/satori.test.ts`
- [ ] T009 [P] [US1] Write the US1 cases in `tests/unit/hero/render.test.ts`. They render `HeroSection` with fixture variants from `tests/unit/hero/fixtures.ts` and assert:
  - Dec 8: the chip text, the gauge aria-label "Patience-o-Meter: 45 of 100, 47 Tabs Open", "45", "47 Tabs Open", the playbook line, "Q1 2027 VERDICT · DEC 8", the label, the reason, and the four stamp words with counts 2/3/2/3;
  - neutral count shown only when > 0;
  - index 0, 19, 20, 39, 40, 59, 60, 79, 80 and 100 each select the matching zone name and `data-pose` on the polaroid figure;
  - exactly one pose `<svg>` in the output;
  - a 200-character verdict label renders unclipped (no `truncate` or `line-clamp` class);
  - SC-005: every rendered copy string equals its `config/site.ts` or `config/zones.ts` value (the test imports config and compares).
  Files: `tests/unit/hero/render.test.ts`
- [ ] T010 [US1] Write the US1 e2e cases in `tests/e2e/hero.spec.ts` (desktop and mobile projects; `test.use({ timezoneId: "Asia/Tokyo" })` in one block, which proves the ET formatting doesn't depend on the visitor's timezone):
  - **"header chip"**: on desktop, the chip text is exactly "UPDATED 2:00 PM ET · NEXT DROP 4:00 PM". With `page.clock.setFixedTime("2026-12-08T21:01:00Z")` before `goto`, it reads "UPDATED 2:00 PM ET · NEXT DROP SOON".
  - **"gauge"**: `getByRole("img", { name: "Patience-o-Meter: 45 of 100, 47 Tabs Open" })` is visible; the needle group's transform contains `rotate(81`; the number "45", "47 Tabs Open" and the playbook text "Small steady buys only." followed by the next event are visible.
  - **"verdict"**: "Q1 2027 VERDICT · DEC 8", "Leaning bull-moderate, not confirmed", the four stamps with their counts and the reason line; the polaroid caption "me, today".
  - **"share"**: the Share button (desktop) and the pill (mobile) each have `aria-haspopup="dialog"` and a box ≥ 44×44. With `context.grantPermissions(["clipboard-read","clipboard-write"])`, a click makes `#share-status` show "Link copied", and the clipboard equals `site.url`. A listener added with `page.addInitScript` that calls `preventDefault()` on `naive:share-open` suppresses the copy (the status stays empty).
  - **"above the fold"** (desktop 1280×800): the bounding boxes of the h1, chip, number, zone name, polaroid and verdict label all end above y = 800 (SC-001).
  Files: `tests/e2e/hero.spec.ts`

### Implementation for User Story 1

- [ ] T011 [P] [US1] Implement `components/Gauge.tsx` per contracts/svg-art.md `Gauge`:
  - the angle from `needleAngle` (data-model.md `Board.index`);
  - arcs at the zone boundaries, colors from `config/tokens.ts`;
  - the pin hub;
  - the optional `needleClassName` on an inner `<g>`, with `style={{ "--sweep-from": "-θdeg" }}` only when the class is set.
  Files: `components/Gauge.tsx`
- [ ] T012 [P] [US1] Implement `components/Gauge.module.css` (research R5):
  - keyframes from `rotate(var(--sweep-from))` through a +3° overshoot at 85% to `rotate(0)`, 600 ms ease-out, played once;
  - `transform-box: view-box; transform-origin: 150px 150px`;
  - `@media (prefers-reduced-motion: reduce) { animation: none }`;
  - no color values.
  If Turbopack's `*.css` Tailwind rule rejects the module, file a hub request (keyframes in `globals.css`) in `hub-requests.md`.
  Files: `components/Gauge.module.css`
- [ ] T013 [P] [US1] Draw the five original poses, one file each, as Satori-safe SVG (viewBox 200×200, token colors, shared couch and body base, details as paths per contracts/svg-art.md "Poses"), plus the `ZoneId` → component map, keyed by data-model.md `Zone.id`; each drawing follows its data-model.md `Zone.pose` description. Extend `tests/unit/hero/zones.test.ts` with "every zone id has a pose".
  Files: `components/mascot/PhoneFaceDown.tsx`, `components/mascot/Doomscrolling.tsx`, `components/mascot/TabsOpen.tsx`, `components/mascot/LimitOrder.tsx`, `components/mascot/PostingRockets.tsx`, `components/mascot/poses.ts`, `tests/unit/hero/zones.test.ts`
- [ ] T014 [US1] Implement `components/Mascot.tsx`: it picks the pose by `zone` (data-model.md `Board.zone`) with an optional `size`, and renders `aria-hidden` SVG only (contracts/svg-art.md `Mascot`). Files: `components/Mascot.tsx`
- [ ] T015 [P] [US1] Implement `components/RefreshChip.tsx` (`"use client"`, research R2):
  - props `asOf` and `nextRefresh` (data-model.md `Board.asOf`, `Board.nextRefresh`);
  - the initial render uses `chipText(asOf, nextRefresh, new Date(asOf))`, so it matches the server HTML;
  - `useEffect` recomputes with `new Date()` and swaps to SOON when the time has passed;
  - fixed min-width so the swap doesn't shift the layout;
  - paper on ink, mono.
  Files: `components/RefreshChip.tsx`
- [ ] T016 [P] [US1] Implement `components/ShareTrigger.tsx` exactly per contracts/share-trigger.md:
  - `ShareTrigger` with `variant` and `onOpen`;
  - `ShareStatus` (`id="share-status"`, `role="status"`, visible, clears after 4 s);
  - the exported event names;
  - the button variant on bear with ink text and a ≥ 44px target; the pill variant ≥ 44×44.
  Files: `components/ShareTrigger.tsx`
- [ ] T017 [US1] Implement `components/Header.tsx`. It returns `<header>` containing:
  - the torn-paper sheet (an arbitrary `clip-path` polygon, a tape strip, `-rotate-1`);
  - the `<h1>` "The Naive Index" as real text: CSS uppercase, `clamp()` size, wrapping, and `sr-only` below `md` (research R7);
  - the tagline with `site.taglineHighlight` on a highlighter span;
  - `RefreshChip` and `ShareTrigger variant="button"` (desktop only, `hidden md:flex`).
  Files: `components/Header.tsx`
- [ ] T018 [US1] Implement `components/PatienceMeter.tsx`, a pinned paper sheet:
  - the `site.meterName` label (on mobile with the "· 2:00 PM ET" time from `formatEt`);
  - `Gauge` with `needleClassName` from `Gauge.module.css` and `label` from `site.gauge.label`;
  - the BEAR/BULL HTML labels;
  - the Anton big number;
  - the zone-name chip (data-model.md `Zone.name`) on its zone token (data-model.md `Zone.color`; white text on zone-1, ink otherwise; research R12);
  - `playbookLine(zone, nextEvent(...))` (data-model.md `Board.events`, `Zone.playbook`).
  Files: `components/PatienceMeter.tsx`
- [ ] T019 [US1] Implement `components/Verdict.tsx`:
  - the polaroid `<figure data-pose={zone}>` with `Mascot`, a fixed aspect ratio and the `site.mascotCaption` figcaption;
  - the yellow sticky with `verdictHeading` (data-model.md `Board.verdict.quarter`, `Board.asOf`), the label (data-model.md `Board.verdict.label`), the counts as `<Stamp status>` plus number (Neutral only when > 0; data-model.md `Board.verdict.counts`) and the reason (data-model.md `Board.verdict.reason`);
  - the label and reason wrap.
  Files: `components/Verdict.tsx`
- [ ] T020 [US1] Replace the slot `components/HeroSection.tsx`:
  - a fragment of `Header` (fallback placement per research R6 until HR-01), the hero row grid (`lg:` 3 columns: `PatienceMeter`, then polaroid and sticky from `Verdict`), and `ShareStatus`;
  - `zoneById` throws at build if the zone is missing.
  Files: `components/HeroSection.tsx`
- [ ] T021 [US1] Run `npm test` and `PORT=3002 npx playwright test tests/e2e/hero.spec.ts -g "header chip|gauge|verdict|share|above the fold"`. Then run `EVIDENCE=1 npx vitest run tests/unit/hero/satori.test.ts`. Fix failures in the US1 files only. Files: US1 files above; `factory/evidence/s2/poses/*.png` (generated)

**Checkpoint**: US1 is fully functional and testable on its own (MVP).

---

## Phase 4: User Story 2 - Know when to ignore the noise (P1)

**Goal**: The caution tape shows only while a Tier-1 event is within 48h of the board clock, lists those events, and is clipped at the edges.

**Independent Test**: The Dec 8 build shows the exact tape text. A render test with a board that has no event inside the window shows no tape.

### Tests for User Story 2 (write first)

- [ ] T022 [P] [US2] Add US2 cases to `tests/unit/hero/render.test.ts`, rendering `HeroSection` and `CautionTape`:
  - Dec 8 → one `role="note"` with "Fed decision Dec 9 · CPI Dec 10, 8:30am · Do not trade the headline";
  - events moved to +72h → no `role="note"` (US2 AS2, the Complexity Tracking deviation);
  - only tier-2 events inside the window → no tape;
  - an event exactly 48h away → tape (inclusive, via s1's real `isWithinEventWindow` from `lib/calendar.ts`);
  - the stripe element carries `aria-hidden="true"`;
  - no `<marquee>` and no animation class.
  Files: `tests/unit/hero/render.test.ts`
- [ ] T023 [P] [US2] Add "caution tape" to `tests/e2e/hero.spec.ts`:
  - the `role="note"` text is exact (via `toHaveText`);
  - the stripes are `aria-hidden`;
  - `getAnimations()` on the tape is empty;
  - at 390 the tape's box may exceed the viewport, but `document.documentElement.scrollWidth <= innerWidth` (US2 AS3).
  Files: `tests/e2e/hero.spec.ts`

### Implementation for User Story 2

- [ ] T024 [US2] Implement `components/CautionTape.tsx` (research R11). Props: `events` and `asOf` (data-model.md `Board.events`, `Board.asOf`).
  - It computes `tapeText(tapeEvents(events, asOf, isWithinEventWindow))` and returns `null` when the result is null.
  - The wrapper has `overflow-x-clip`. The band is `w-[calc(100%+2rem)] -mx-4 sm:-mx-6` and `-rotate-[1.2deg]`, with an aria-hidden highlighter/ink `repeating-linear-gradient` from theme variables, never `100vw`.
  - The text is an ink plate with highlighter Anton type, uppercase via CSS, and `role="note"`.
  - Files: `components/CautionTape.tsx`
- [ ] T025 [US2] Mount `CautionTape` in `components/HeroSection.tsx` after the hero row. Run the US2 unit and e2e cases at `PORT=3002`. Files: `components/HeroSection.tsx`

**Checkpoint**: US1 and US2 both pass on their own.

---

## Phase 5: User Story 3 - Understand the game and who made it (P2)

**Goal**: The intro band with the four steps, "How the needle moves", the zones card with the current zone marked, the outro (photo slot, author copy, three stickers) and the footer.

**Independent Test**: `hero.spec.ts` "intro", "zones", "outro" and "footer", plus the US3 render cases.

### Tests for User Story 3 (write first)

- [ ] T026 [P] [US3] Add US3 cases to `tests/unit/hero/render.test.ts`, rendering `OutroSection`, `Footer` and `HeroSection`:
  - **Intro**: `site.intro` (desktop element) and `site.introShort` (mobile element) both present, with the four `site.steps` and `site.stepNotes` in order.
  - **"How the needle moves"**: the heading and all `site.howItMoves.lines`.
  - **Zones card**: five rows "min–max name · playbook" from `config/zones.ts`. Only the current zone has `aria-current="true"` plus the `site.zonesCard.current` text.
  - **Outro**: with `site.outro.photo` null, the placeholder renders with `alt=""`/`aria-hidden`; with a photo path, an `<img>` with `alt={site.outro.photoAlt}`, width and height.
  - **Stickers**: each non-null `site.links.*` renders as a sticker with `target="_blank"` and `rel="noopener noreferrer"`; a null link renders no sticker.
  - **No monetization**: the output has no text matching `/tip|donat|coffee|affiliate|sponsor/i`.
  - **Footer**: `site.disclaimer`, `site.sources`, and `site.fredNotice` linked to `site.fredUrl`.
  Files: `tests/unit/hero/render.test.ts`
- [ ] T027 [P] [US3] Add "intro", "zones", "outro" and "footer" to `tests/e2e/hero.spec.ts`:
  - **intro**: exact PRD intro text visible on desktop; `introShort` visible on mobile (and the long form hidden); the four steps in order.
  - **zones**: five zones with PRD §4 ranges and playbooks; "47 Tabs Open" has `aria-current="true"` and the marker text.
  - **outro**: exact author copy (both paragraphs and the signoff); the caption "the culprit"; three links named "LinkedIn ↗", "X ↗" and "See the math on GitHub ↗", with `href` equal to `site.links.*`, `target="_blank"` and `rel` containing `noopener`. This needs HR-04. Until then the assertion fails by design.
  - **footer**: the disclaimer, the sources line and the FRED notice link (`href = site.fredUrl`).
  Files: `tests/e2e/hero.spec.ts`

### Implementation for User Story 3

- [ ] T028 [P] [US3] Implement `components/IntroBand.tsx`:
  - a black band with paper text;
  - `site.intro` at `md+` and `site.introShort` below `md` (two elements; the hidden one uses `hidden`/`md:block`, never sr-only, so it isn't read twice);
  - the four steps as a 4-column `auto-fit` grid with a highlighter rule and number.
  Mount it in `components/HeroSection.tsx` between the header and the hero row. Files: `components/IntroBand.tsx`, `components/HeroSection.tsx`
- [ ] T029 [P] [US3] Implement `components/HowItMoves.tsx`: a lined-paper note (paper with a `repeating-linear-gradient` of improving lines from theme variables), marker heading, numbered `site.howItMoves.lines`, all ink text (no red, research R12). Files: `components/HowItMoves.tsx`
- [ ] T030 [P] [US3] Implement `components/Zones.tsx`. Props `current: ZoneId` (data-model.md `Board.zone`). A manila card with `site.zonesCard.heading` and a list of five rows from `config/zones.ts` (data-model.md `Zone.min`, `Zone.max`, `Zone.name`, `Zone.playbook`). The current row is bold, has `aria-current="true"` and appends `site.zonesCard.current`. Files: `components/Zones.tsx`
- [ ] T031 [P] [US3] Implement `components/CulpritPlaceholder.tsx`: an original cartoon placeholder SVG with token colors, `aria-hidden`, fixed square aspect. Files: `components/CulpritPlaceholder.tsx`
- [ ] T032 [US3] Implement `components/Outro.tsx`:
  - the polaroid with `next/image` (data-model.md Site config `outro.photo`, nullable: width and height set, `alt={site.outro.photoAlt}`) or `CulpritPlaceholder` when it is null, captioned `site.outro.photoCaption`;
  - the taped paper note with the `site.outro.heading` h2, the body paragraphs and the signoff;
  - stickers from `site.stickers` and data-model.md Site config `links` (each nullable), omitting null links:
    - LinkedIn: white on bull;
    - X: paper on ink;
    - GitHub: ink on highlighter;
    - all with a 3px ink border, `min-h-11`, `target="_blank"` and `rel="noopener noreferrer"`.
  - Mobile: an 80px photo and the same fixed copy (research R13).
  Files: `components/Outro.tsx`
- [ ] T033 [US3] Replace the slot `components/OutroSection.tsx`: a wrapper with a two-column (`md+`) row of `HowItMoves` and `Zones current={board.zone}`, then `Outro`. If `OutroSection` needs the board while `app/page.tsx` passes no props, read it from `@/app/board` inside the component (no hub change needed). Files: `components/OutroSection.tsx`
- [ ] T034 [P] [US3] Replace the slot `components/Footer.tsx`: `<footer>` on ink with paper text; `site.disclaimer` (semibold), `site.sources`, and `site.fredNotice` as a link to `site.fredUrl` with `min-h-11`; max-width 1200 container. Files: `components/Footer.tsx`
- [ ] T035 [US3] Run the US3 unit and e2e cases at `PORT=3002` and fix them. If HR-04 is still open, record the expected sticker failure in `hub-requests.md`. Files: US3 files above; `specs/002-corkboard-hero/hub-requests.md`

**Checkpoint**: US1–US3 all pass on their own.

---

## Phase 6: User Story 4 - Works on a phone, for everyone (P1)

**Goal**: The sticky mobile bar, the PRD §3 mobile order, no horizontal scroll at 320/390/768, every target ≥ 44px, reduced motion, axe-clean contrast, and Lighthouse readiness.

**Independent Test**: The `hero.spec.ts` "sticky bar", "overflow and targets", "motion" and "axe" cases pass on both projects. The evaluator runs Lighthouse.

### Tests for User Story 4 (write first)

- [ ] T036 [P] [US4] Add "sticky bar" to `tests/e2e/hero.spec.ts`. On mobile:
  - the bar with "THE NAIVE INDEX" and the SHARE pill is visible at load;
  - after `scrollIntoView` on the outro heading, the bar's `getBoundingClientRect().top` is 0 and it is still visible.
  On desktop the bar is hidden. Files: `tests/e2e/hero.spec.ts`
- [ ] T037 [P] [US4] Add "overflow and targets" to `tests/e2e/hero.spec.ts`. For widths 320, 390 and 768 (`page.setViewportSize`):
  - `scrollWidth <= innerWidth`;
  - every visible `a, button` (the skip link is excluded unless focused) has a bounding box ≥ 44×44.
  Files: `tests/e2e/hero.spec.ts`
- [ ] T038 [P] [US4] Add "motion" to `tests/e2e/hero.spec.ts`:
  - with `page.emulateMedia({ reducedMotion: "reduce" })`, `document.getAnimations()` has no running animation of more than 1 ms, and the needle group's transform contains `rotate(81`;
  - without reduced motion, exactly one animation exists and its target is inside the gauge needle group.
  Files: `tests/e2e/hero.spec.ts`
- [ ] T039 [P] [US4] Add "axe" to `tests/e2e/hero.spec.ts`:
  - `AxeBuilder` with tags `wcag2a`, `wcag2aa`, `wcag21a` and `wcag21aa` has no violations (stamps, stickers, chip, playbook and footer included);
  - exactly one `h1`;
  - a `<main>` and a `<footer>` exist;
  - no small text on cork (US4 AS5; axe can't judge contrast over the cork `background-image`, so this is checked directly): for every visible element with its own text, walk up to the first ancestor whose computed `background-color` is not transparent. If that ancestor is `<body>` (cork), the text must be ≥ 24px, weight ≥ 700 and ink;
  - the layout-shift sum from a buffered `PerformanceObserver` is ≤ 0.1 after load plus 1 s.
  Files: `tests/e2e/hero.spec.ts`

### Implementation for User Story 4

- [ ] T040 [US4] Implement `components/MobileTopBar.tsx`: `md:hidden sticky top-0 z-40`, ink background, the Anton logo `site.name` marked `aria-hidden`, and `ShareTrigger variant="pill"`; full bleed. Files: `components/MobileTopBar.tsx`
- [ ] T041 [US4] Place the bar per research R6:
  - If HR-01 has landed, `components/Header.tsx` returns a fragment `<MobileTopBar/><header>…</header>` and `HeroSection` drops its header.
  - Otherwise, `HeroSection` renders `MobileTopBar` as its first fragment child with `-mx-4 sm:-mx-6 -mt-8`, so its sticky parent is `<main>`.
  Files: `components/Header.tsx`, `components/HeroSection.tsx`
- [ ] T042 [US4] Apply the PRD §3 mobile order and sizing (plan "Layout notes"):
  - the gauge card label shows the time on mobile;
  - `Verdict` becomes one yellow card with an 84px round mascot avatar (the same single pose instance) below `md`;
  - the tape after the verdict;
  - `HowItMoves`, then `Zones`, then `Outro` with an 80px photo;
  - rotations are static only.
  Files: `components/PatienceMeter.tsx`, `components/Verdict.tsx`, `components/HeroSection.tsx`, `components/OutroSection.tsx`, `components/Outro.tsx`
- [ ] T043 [US4] Run the US4 e2e cases. Fix any overflow, target-size or contrast findings in the s2 components only. Capture `STREAM=s2 PORT=3002 npm run screenshot` (`factory/evidence/s2/home-1280.png`, `home-390.png`) and check by eye at 1280 and 390 that there is no horizontal scroll. Files: s2 components as needed; `factory/evidence/s2/*.png` (generated)

**Checkpoint**: All four stories pass on their own.

---

## Phase 7: Polish & Cross-Cutting

- [x] T044 [P] (results: see "T044 proxy results" at the end) Check the performance proxies (research R10) and record the numbers in the hand-off note:
  - `grep -l '"use client"' components/` lists only `RefreshChip.tsx` and `ShareTrigger.tsx`;
  - `out/index.html` contains exactly one `data-pose` figure;
  - no new font or weight beyond I0;
  - the polaroid and photo have fixed aspect ratios.
  Files: none modified (read-only check)
- [ ] T045 [P] Bring `specs/002-corkboard-hero/hub-requests.md` (status of HR-01…HR-07) and `contracts/*.md` up to date with any signature change made during the build. Files: `specs/002-corkboard-hero/hub-requests.md`, `specs/002-corkboard-hero/contracts/share-trigger.md`, `specs/002-corkboard-hero/contracts/svg-art.md`
- [x] T046 (written: `evaluator-handoff.md`) Prepare the evaluator hand-off per `quickstart.md`: the scenario → check table from plan.md with test names; the screenshots at 1280/390 and the pose PNGs; and the request for evaluator Lighthouse (mobile, `out/` served by `node scripts/serve-out.mjs 3002`; gates Performance ≥ 90, Accessibility ≥ 95, CLS ≤ 0.1; collisions.md C14 says only the evaluator runs it). Files: `factory/evidence/s2/` (evidence only)
- [ ] T047 Final gate (`superpowers:verification-before-completion`): run `npm run check`, `PORT=3002 npm run e2e` and `npm run build`. All three must pass, including the I0 `skeleton.spec.ts` (needs HR-05) and the Dec 8 golden test. Paste the command outputs into the hand-off. Files: none modified

---

## Dependencies & Execution Order

- **Setup (T001–T002)**: start immediately.
- **Foundational (T003–T006)**: T003 → T004. T005 runs in parallel with T003/T004. T006 gates every story phase (HR-02, HR-03).
- **US1 (T007–T021)**: after Phase 2. It is the MVP.
- **US2 (T022–T025)**: after Phase 2. It touches `HeroSection.tsx` after T020, so it runs after US1 in practice. Its tests can be written alongside US1.
- **US3 (T026–T035)**: after Phase 2. Independent of US1/US2 except T028 (mounts in `HeroSection.tsx`).
- **US4 (T036–T043)**: after US1–US3 (it verifies the whole page).
- **Polish (T044–T047)**: after US4.
- **External**:
  - s1 merged before any build or e2e run (T021 onward needs the real `isWithinEventWindow`);
  - s3 merged before T019 is built against the final `Stamp`;
  - HR-05 before T047;
  - HR-04 for the sticker assertion in T027.

### Within each story
Tests are written and seen failing → art and leaf components → composition in a slot file → run.

## Parallel Opportunities

- Phase 1: T002 runs in parallel with T001.
- Phase 2: T005 runs in parallel with T003/T004.
- US1: T007, T008 and T009 together. Then T011, T012, T013, T015 and T016 together (different files). T014, T017, T018, T019 and T020 run in sequence.
- US2: T022 runs in parallel with T023.
- US3: T026 runs in parallel with T027. Then T028, T029, T030, T031 and T034 together. T032 → T033 run in sequence.
- US4: T036, T037, T038 and T039 together. Then T040 → T041 → T042 → T043.

### Parallel example: User Story 1
```text
Task: "T007 svg-safety test in tests/unit/hero/svg-safety.test.ts"
Task: "T008 satori render test in tests/unit/hero/satori.test.ts"
Task: "T009 render variants in tests/unit/hero/render.test.ts"
# then
Task: "T011 Gauge in components/Gauge.tsx"
Task: "T013 poses in components/mascot/*.tsx"
Task: "T015 RefreshChip in components/RefreshChip.tsx"
Task: "T016 ShareTrigger in components/ShareTrigger.tsx"
```

## Implementation Strategy

### MVP first (US1)
Phases 1–2, then US1, then stop and validate: the Dec 8 hero at 1280 and 390, Satori proof, poses evidence.

### Incremental delivery
US1 (hero) → US2 (tape) → US3 (story and outro, footer) → US4 (mobile and accessibility gates) → Polish → evaluator. Each checkpoint runs `npm run check` plus the story's e2e subset at `PORT=3002`.

## Notes
- [P] means a different file with no dependency on an incomplete task.
- Commit each finished group of related files on `s2-hero` (`feat(s2): …`, `test(s2): …`). Never push or merge.
- Total: 47 tasks.

## T044 proxy results (round 1, 2026-12-09, build of the s2-hero tip)

- `"use client"` files in `components/`: `RefreshChip.tsx`, `ShareTrigger.tsx` (s2) and `Evidence.tsx`, `SignalCard.tsx` (s3, not s2's). s2 adds exactly two islands.
- `out/index.html` contains exactly one `data-pose` figure (count = 1). Page size 100,770 bytes.
- Pose markup stays under 15,360 bytes each (enforced by `svg-safety.test.ts`).
- No new font or weight beyond I0: s2 adds no `next/font` import and no font file.
- The polaroid and the photo slot are fixed-aspect (`aspect-square`); layout shift ≤ 0.1 is asserted in `hero.spec.ts` "axe, landmarks and layout shift".
- Lighthouse is left to the evaluator (collisions.md C14).
