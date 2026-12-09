---

description: "Tasks for share cards and the share sheet (stream s5)"
---

# Tasks: Share Cards and Share Sheet

**Input**: Design documents from `specs/005-share-cards/` (plan.md, spec.md, research.md, data-model.md, contracts/render-cards-cli.md, contracts/share-sheet.md, quickstart.md, hub-requests.md)

**Tests**: Required. Every acceptance scenario names its check (principle 10). `lib/featured.ts` and the pure card models are test-first (`superpowers:test-driven-development`): write the test, run it, see it fail, then implement. UI and card-art tasks use `frontend-design:frontend-design`.

**Organization**: by user story. US1 (OG + meta) and US2 (share sheet) are P1; US3 (age-well) and US4 (receipt) are P2.

## Format: `[ID] [P?] [Story] Description … Files: … Check: …`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US4 from spec.md
- **Check**: the command or observation that proves the task is done.

## Path Conventions

- Worktree on branch `s5-share`. Paths are relative to the repo root.
- s5 may edit only: `lib/featured.ts`, `config/cards.ts` (new, HR-3), `cards/**`, `assets/fonts/**`, `scripts/render-cards.tsx`, `app/share-meta.ts`, `components/ShareSheet.tsx`, `tests/unit/cards/**`, `tests/e2e/share.spec.ts`, `factory/evidence/s5/**` (test output) and this spec folder.
- Never edit: `package.json`, lockfile, `.github/**`, `app/layout.tsx`, `app/page.tsx`, `app/board.ts`, `config/site.ts`, `config/tokens.ts`, `lib/schema.ts`, `.gitignore`, any s2/s3 component, and s6's `components/Evidence.tsx`, `components/OutroSection.tsx`, `components/HowItMoves.tsx`. Needs go into `hub-requests.md`.
- No new npm dependency may be added (all needed packages are pinned; plan Technical Context).
- Previews and e2e use `PORT=3005`.

---

## Phase 1: Setup

- [ ] T001 Gate: after `git rebase mvp`, check HR-1 (`grep -n '"prebuild"' package.json`) and HR-2 (`grep -n 'public/cards' .gitignore`). If missing, run `npm run cards` by hand before every build or e2e run; only T034 strictly waits for HR-1. Files: `package.json`, `.gitignore` (read only), `specs/005-share-cards/hub-requests.md`. Check: grep output recorded in the PR notes.
- [ ] T002 [P] Vendor the fonts (research R3): download static TTFs from google/fonts (`ofl/anton/Anton-Regular.ttf`, `ofl/permanentmarker/PermanentMarker-Regular.ttf`, `ofl/spacemono/SpaceMono-Regular.ttf`, `ofl/spacemono/SpaceMono-Bold.ttf`) and the rsms/inter release (`Inter-Regular.ttf`, `Inter-SemiBold.ttf`), plus each family's `OFL.txt`, and record source URLs and SHA-256 in `assets/fonts/README.md`. Files: `assets/fonts/*.ttf`, `assets/fonts/*-OFL.txt`, `assets/fonts/README.md`. Check: `file assets/fonts/*.ttf` reports TrueType; total size < 2 MB.
- [ ] T003 [P] Create `config/cards.ts` per data-model.md (`cards.specs`, `dir`, `downloadName`, `maxBytes`, `maxLen`, `copy`, `sheet`, `links`) with the copy in research R9 and R14; typed `as const`, no `@`, no hex values. Files: `config/cards.ts`. Check: `npm run typecheck`.
- [ ] T004 [P] Test fixtures (data-model.md inputs): build boards from `data/latest.json` with `Latest.parse`: `dec8`, `noFlip` (`lastFlip: null`), `humanFeatured` (`lastFlip` → `spy`), `staleBoard` (yield10 `stale: true`), `longLabels` (board where post text/labels/notes are 2× `cards.maxLen`, via a patched configs array passed to the models), `allUnread` (every scored signal `score: null`, `asOf: null`), `tieBoard` (no flip, two signals at |score| 2 with different `weightBp`). Files: `tests/unit/cards/fixtures.ts`. Check: imported by later tests; `npm run typecheck`.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the shared selector, pure models, the Satori-safe parts and the render pipeline every card uses.

- [ ] T005 [P] Write failing tests for `pickFeaturedSignal` (research R7, data-model.md FeaturedSignal): Dec 8 → `yield10` (lastFlip); `noFlip` → largest |score| scored signal; `tieBoard` → higher `weightBp`, then config order; lastFlip naming a `score: null` signal → falls back; event tiles and never-read signals never returned; `allUnread` → `null`; the input board is not mutated. Run `npx vitest run tests/unit/cards/featured.test.ts` and see it fail. Files: `tests/unit/cards/featured.test.ts`. Check: red run recorded.
- [ ] T006 Implement `pickFeaturedSignal(board, configs)` in `lib/featured.ts`: pure, no I/O, no clock (principle 4). Files: `lib/featured.ts`. Check: T005 green; `npm run check` (Dec 8 golden still passes).
- [ ] T007 [P] Write failing tests for `config/cards.ts` (data-model.md `config/cards.ts` validation): unique ids and files; sizes exactly 1200×630, 1200×675, 1080×1080; every template's placeholders are filled by the models; links are https; no `@` in any string; `maxBytes` = 300000. Files: `tests/unit/cards/config.test.ts`. Check: red then green after T003 is aligned.
- [ ] T008 [P] Write failing tests for the shared pure helpers in `cards/model.ts` (research R10, R13; data-model.md CardSpec, ShareModel): `clip` (≤ max code points, ends with `…`, untouched when short, surrogate-safe); `etDate(board.asOf)` = `2026-12-08`; `shareText(dec8)` = `Today's market vibe: 45 — 47 Tabs Open. 2 bullish, 3 bearish. naiveindex.com` with no `@`; `xIntentUrl` = `https://x.com/intent/post?text=` + encoded text, no `url=` param; `shareUrl` = `${site.url}/?d=2026-12-08`; `linkedInUrl` encodes it; `cardSpecs(dec8)` gives `href` `/cards/og.png?v=2026-12-08`, `downloadName` `naive-index-og-2026-12-08.png`, filled alt `Patience-o-Meter 45, 47 Tabs Open, 2 bullish, 3 bearish`; `receiptNo` and `barcode` are stable for the same asOf+index and differ for another. Files: `tests/unit/cards/model.test.ts`. Check: red run recorded.
- [ ] T009 Implement those helpers in `cards/model.ts` (pure; imports `config/site.ts`, `config/cards.ts`, `config/zones.ts`, `lib/hero.ts` `fill`/`formatEt`, `lib/calendar.ts` `nyDate`; never the clock). Files: `cards/model.ts`. Check: T007 and T008 green.
- [ ] T010 [P] Implement `collectText(element)` (walks React elements and function components to their string children; research R11) with tests on a small tree. Files: `cards/text.ts`, `tests/unit/cards/text.test.ts`. Check: `npx vitest run tests/unit/cards/text.test.ts` green.
- [ ] T011 Build the Satori-safe parts with inline styles and `colors` from `config/tokens.ts` only (research R2, R14): `CardStamp` (status word, token bg, ink border, dashed for neutral, rotated), `MarkIcon` (SVG path per status: up triangle, up-right arrow, three dots, down triangle, dash), `CardSparkline` (polyline, no className), `PinnedPost` (red pin, initials avatar, name, "Overheard on X · parody", text; data-model.md PostModel), `CautionStrip` (domain on highlighter tape), `FinePrint` (disclaimer + FRED short notice). Files: `cards/parts.tsx`. Check: `npm run typecheck`; a grep test in T013 finds no `className` or `#` hex in `cards/`.
- [ ] T012 Implement `loadFonts()` and `renderCards(board, fonts)` (contracts/render-cards-cli.md "Pure API"): satori with the six fonts and a `loadAdditionalAsset` that throws `Missing glyph for "<segment>"`; resvg with `font.loadSystemFonts: false`, `fitTo` original width; return `RenderedCard[]` in spec order. Start with a placeholder element per card so the pipeline is testable before the art lands. Files: `cards/render.ts`. Check: T013 green.
- [ ] T013 Write render tests: each PNG has the exact width/height from `cards.specs` (read IHDR bytes); each ≤ `cards.maxBytes`; rendering `dec8` twice is byte-identical; three cards < 20 s (`performance.now()`); a card containing an unsupported glyph (e.g. "😀") rejects with "Missing glyph"; `cards/` source contains no `className=` and no `#[0-9a-f]{3,6}` literals. `EVIDENCE=1` writes the PNGs to `factory/evidence/s5/`. Files: `tests/unit/cards/render.test.ts`. Check: `npx vitest run tests/unit/cards/render.test.ts` green.
- [ ] T014 Implement the CLI per contracts/render-cards-cli.md: `--in`/`--out` args, `Latest.parse`, `pickFeaturedSignal` null → exit 1 and write nothing, manifest skip (`boardSha256` + per-file sha256), temp-file + rename, > 300 KB → exit 1, one summary line per card. Files: `scripts/render-cards.tsx`. Check: `npm run cards` writes three PNGs and `manifest.json`; second run prints `cards up to date`; `npm run cards -- --in <allUnread json in a temp dir>` exits 1 with no files written (covered by a test that spawns `npx tsx scripts/render-cards.tsx` in `tests/unit/cards/cli.test.ts`).

**Checkpoint**: `npm run cards` renders three correctly sized placeholder PNGs offline and deterministically.

---

## Phase 3: User Story 1 - The link preview sells the click (Priority: P1) MVP

**Goal**: a 1200×630 OG card and the OG/Twitter head tags.

**Independent test**: render from Dec 8, check size and contents; read the built page's head.

- [ ] T015 [P] [US1] Write failing tests for `ogModel(board, configs)` (data-model.md OgModel): Dec 8 → index 45, zone "47 Tabs Open", `markerPct` 45, meter title "PATIENCE-O-METER™ · DEC 8, 2026", post = Bond Guy with "Overheard on X · parody" (featured via `pickFeaturedSignal`), stamp `bearish`, pose `tabs-open`, tagline, domain, disclaimer, FRED notice; `longLabels` → every string within `cards.maxLen`. Files: `tests/unit/cards/og.test.ts`. Check: red run recorded.
- [ ] T016 [US1] Implement `ogModel` in `cards/model.ts`. Files: `cards/model.ts`. Check: T015 green.
- [ ] T017 [US1] Build the OG card (frontend-design): cork background with a sparse dot texture, meter sheet (paper) with the number in Anton, zone name in Permanent Marker, a five-segment zone strip with a marker at `markerPct`, `Gauge` (no `needleClassName`); the featured `PinnedPost` with its `CardStamp`; the mascot polaroid using `poses[zone]` with "me, today"; the tagline on a highlighter sticky; `CautionStrip` with the domain; `FinePrint`. Wire it into `renderCards`. Files: `cards/OgCard.tsx`, `cards/render.ts`. Check: `EVIDENCE=1 npx vitest run tests/unit/cards/render.test.ts` and inspect `factory/evidence/s5/og.png` against AS-1.1 (screenshot); size ≤ 300 KB.
- [ ] T018 [P] [US1] Card text test for OG (SC-002, AS-1.1): `collectText(OgCard(ogModel(dec8)))` contains "45", "47 Tabs Open", "Overheard on X · parody", "BEARISH", "me, today", `site.tagline`, `site.domainLabel`, `site.disclaimer`, `site.fredNoticeShort`; contains no `@`. Files: `tests/unit/cards/cards-text.test.ts`. Check: green.
- [ ] T019 [P] [US1] Write failing tests for `shareMetadataFor(board)` (contracts/share-sheet.md, AS-1.2): `openGraph.images[0]` = `{ url: "https://the-naive-index.pages.dev/cards/og.png?v=2026-12-08", width: 1200, height: 630, alt: <OG alt>, type: "image/png" }`; `twitter.card` = `summary_large_image`; `twitter.images[0].url` equal to the OG URL with the same alt; `openGraph.title`/`description`/`url`/`siteName`/`type` set; the URL is built from `site.url`, not hard-coded. Files: `tests/unit/cards/meta.test.ts`. Check: red run recorded.
- [ ] T020 [US1] Implement `shareMetadataFor` and `shareMetadata` (from `app/board.ts`) in the slot file (research R4). Files: `app/share-meta.ts`. Check: T019 green; after `npm run build`, `grep -o '<meta[^>]*og:image[^>]*>' out/index.html` shows the absolute `?v=2026-12-08` URL, width and height.

**Checkpoint**: OG PNG and tags complete; AS-1.3 (X and LinkedIn inspectors) is a manual operator check after deploy.

---

## Phase 4: User Story 2 - Share today's vibe (Priority: P1)

**Goal**: the share sheet dialog with the three cards and four actions.

**Independent test**: Playwright opens the sheet and exercises each action at 1280 and 390.

- [ ] T021 [P] [US2] Write the e2e spec first (contracts/share-sheet.md), both projects: (a) before opening, no `img[src*="/cards/"]` in the DOM; (b) desktop clicks "Share today's vibe", mobile clicks the SHARE pill → `dialog#share-sheet` is open, has `aria-labelledby` pointing at a visible heading, focus is inside, three thumbnails with non-empty alt, (AS-2.1); (c) Tab cycles only inside the dialog; Escape closes and focus returns to the trigger; reopen and the Close button does the same (AS-2.1, SC-005); (d) Download on each card → `page.waitForEvent("download")`, `suggestedFilename()` = `naive-index-<id>-2026-12-08.png` (AS-2.2); (e) with clipboard permissions granted, Copy link → clipboard text = `https://the-naive-index.pages.dev/?d=2026-12-08` and a visible in-dialog "Link copied" (AS-2.3); (f) with `navigator.clipboard.writeText` rejecting (`addInitScript`), a visible read-only input holds the URL (Edge Case); (g) Post to X `href` = `https://x.com/intent/post?text=` + the encoded PRD text, `target=_blank`, `rel` has `noopener`; Post to LinkedIn `href` = share-offsite with the encoded `?d=` URL (AS-2.4); (h) at 390, `scrollWidth <= clientWidth` with the sheet open and every button/link in the dialog has a bounding box ≥ 44×44 (AS-2.5); (i) axe has no violations inside the open dialog; (j) the head has `og:image` and `twitter:card` (AS-1.2 in the built page); (k) `EVIDENCE=1` saves sheet screenshots `factory/evidence/s5/sheet-1280.png` and `sheet-390.png`. Files: `tests/e2e/share.spec.ts`. Check: `PORT=3005 npx playwright test tests/e2e/share.spec.ts` runs and fails on the placeholder sheet.
- [ ] T022 [US2] Implement the dialog shell (frontend-design): `"use client"`, `<dialog id="share-sheet" aria-labelledby>`, `SHARE_OPEN_EVENT` listener → remember invoker, `showModal()`, `preventDefault()` only if `dialog.open`; `close` handler restores focus and resets copy state; Close button ≥ 44px; pinned paper-sheet styling with Tailwind theme tokens only; single column, `max-h-dvh`, `overflow-y-auto`, `overscroll-contain` below 640px; fade only under `motion-safe`. Files: `components/ShareSheet.tsx`. Check: T021 (a)–(c), (h), (i) green.
- [ ] T023 [US2] Add the three card tiles and actions: thumbnails via `next/image` (`unoptimized`, fixed width/height from `cardSpecs`, `loading="lazy"`) mounted only after the first open; Download `<a download>` per card; Copy link with in-dialog `role="status"` and the clipboard fallback input; Post to X and Post to LinkedIn links from `cards/model.ts`; all labels from `config/cards.ts`. Files: `components/ShareSheet.tsx`. Check: T021 (d)–(g), (j) green; T021 (k) evidence written.
- [ ] T024 [US2] Keyboard-only pass (SC-005) and 2-tap check (SC-003): from the trigger, Download, Copy link and Post to X are each reachable in one activation after opening. Add assertions for both to the e2e spec. Files: `tests/e2e/share.spec.ts`. Check: green on desktop and mobile projects.

**Checkpoint**: US1 + US2 are the P1 MVP: tags, OG PNG and a working sheet (the age-well and receipt tiles show the Phase 2 placeholders until US3/US4).

---

## Phase 5: User Story 3 - "Did this post age well?" (Priority: P2)

**Goal**: the 1200×675 black verdict card.

**Independent test**: render from fixtures with and without `lastFlip`.

- [ ] T025 [P] [US3] Write failing tests for `ageWellModel(board, configs)` (data-model.md AgeWellModel, research R8, R14): Dec 8 → Bond Guy post with "Overheard on X · parody", label "10Y yield", reading `{ kind: "value", display: "5.03%", spark: [5 values], asOf: "2026-12-07", stale: false }`, `needed` "UNDER 4.5%", `readsAs` "BEARISH", source "SRC: FRED DGS10", stamp `bearish`, timestamp "DEC 8 2026 · 2:00 PM ET"; `noFlip` → the largest-|score| signal (AS-3.2); `humanFeatured` → reading `{ kind: "human", note, readLine: "READ BY A HUMAN · Dec 7" }` and no spark; `staleBoard` → `stale: true` and a `STALE · Dec 7` line; `longLabels` → all strings within `cards.maxLen`. Files: `tests/unit/cards/age-well.test.ts`. Check: red run recorded.
- [ ] T026 [US3] Implement `ageWellModel` in `cards/model.ts`. Files: `cards/model.ts`. Check: T025 green.
- [ ] T027 [US3] Build the age-well card (frontend-design): ink background, "Did this post age well?" title, `PinnedPost` left, paper receipt right ("*** RECEIPT ***", timestamp, label, value or human note, dotted-leader NEEDED and READS AS rows, `CardSparkline`, SRC and AS OF lines), a big rotated `CardStamp` overlapping the receipt, domain and `FinePrint`. Wire into `renderCards`; add text assertions (AS-3.1, SC-002: title, "Overheard on X · parody", "5.03%", "NEEDED", "UNDER 4.5%", "READS AS", "BEARISH", "SRC: FRED DGS10", domain, disclaimer, FRED notice, no `@`). Files: `cards/AgeWellCard.tsx`, `cards/render.ts`, `tests/unit/cards/cards-text.test.ts`. Check: tests green; `factory/evidence/s5/age-well.png` inspected against AS-3.1 (screenshot); human-featured variant also saved as `age-well-human.png` and inspected.

---

## Phase 6: User Story 4 - Today's market, itemized (Priority: P2)

**Goal**: the 1080×1080 yellow thermal receipt.

**Independent test**: render from the Dec 8 fixture.

- [ ] T028 [P] [US4] Write failing tests for `receiptModel(board, configs)` (data-model.md ReceiptModel, ReceiptLine): Dec 8 → 12 lines in board order; `yield10` mark `bear` word "BEAR"; `breakeven10` "BULL"; `brent` "IMPROVING"; `cpi` "PENDING"; `spy` suffix "(human-read)"; counts 2/3/2/3/0; total 45; zone "47 Tabs Open"; cashier "CASHIER: SOME GUY ON X"; timestamp "DEC 8 2026 · 2:00 PM ET" from `board.asOf` (never render time); a never-read signal → suffix "not read yet"; `staleBoard` → "(stale)"; `longLabels` → labels within `cards.maxLen.label`; a 13-signal board → 11 lines + "+2 more"; same board → same `receiptNo` and `barcode`. Snapshot the Dec 8 and long-label line lists (Clarification Q5). Files: `tests/unit/cards/receipt.test.ts`. Check: red run recorded.
- [ ] T029 [US4] Implement `receiptModel` in `cards/model.ts`. Files: `cards/model.ts`. Check: T028 green.
- [ ] T030 [US4] Build the receipt card (frontend-design): highlighter background, a paper receipt with zigzag perforated top and bottom edges (SVG polygons), Space Mono, header (title, tagline, receipt no., timestamp, cashier), 12 line items each with `MarkIcon` + word, counts, "TOTAL VIBE" with the index in Anton, zone in Permanent Marker, the barcode (rects from `barcode`), "NO REFUNDS. NOT FINANCIAL ADVICE.", full disclaimer in small print, FRED notice, domain. Wire into `renderCards`; add text assertions (AS-4.1, SC-002, research R11). Files: `cards/ReceiptCard.tsx`, `cards/render.ts`, `tests/unit/cards/cards-text.test.ts`. Check: tests green; `factory/evidence/s5/receipt.png` and `receipt-long.png` (long-label board) inspected against AS-4.1 and the 12-item edge case (screenshot); size ≤ 300 KB.

---

## Phase 7: Polish and cross-cutting

- [ ] T031 [P] Golden hashes (research R6): `golden.test.ts` asserts sha256 of each Dec 8 PNG against `golden.json` only when `process.env.CI && process.platform === "linux"`; `UPDATE_GOLDEN=1` rewrites the file. Seed it in `node:24` Docker per quickstart §2. Files: `tests/unit/cards/golden.test.ts`, `tests/unit/cards/golden.json`. Check: skipped locally on macOS; passes in the Linux container.
- [ ] T032 [P] Guardrail sweep (principle 7, SC-002): one test renders `collectText` for all three cards on every fixture and asserts the disclaimer and domain are present and no `@` appears; asserts `shareText` has no `@` on every fixture. Files: `tests/unit/cards/cards-text.test.ts`. Check: green.
- [ ] T033 Re-check every touched file against the ownership list (Path Conventions): `git diff --name-only mvp...HEAD` shows only s5 files and this spec folder. Files: none edited. Check: command output in the PR notes.
- [ ] T034 Final gate (requires HR-1): `npm run check`, then `PORT=3005 npm run e2e`, then `npm run build`; confirm `out/cards/{og,age-well,receipt}.png` exist and `out/index.html` has the OG tags; `EVIDENCE=1` run for evidence PNGs at 1280 and 390; hand off to the evaluator (Lighthouse, screenshots) and list AS-1.3 as the operator's manual check. Files: none edited (`factory/evidence/s5/**` written). Check: all three commands exit 0, output recorded in the handoff.

---

## Dependencies and execution order

- Phase 1 → Phase 2 → stories. T006 depends on T005; T009 on T007/T008; T012 on T011; T013/T014 on T012.
- US1 (T015–T020) and US2 (T021–T024) can run in parallel after Phase 2; US2 uses whatever PNGs exist.
- US3 (T025–T027) and US4 (T028–T030) are independent of each other and of US2; they share `cards/model.ts`, `cards/render.ts` and `cards-text.test.ts`, so tasks editing those files run one at a time.
- e2e and build runs (T020, T021–T024, T034) need fresh PNGs: with HR-1 the `prebuild` hook renders them; before that, run `npm run cards` by hand.
- T034 last.

## Parallel examples

- Phase 1: T002, T003, T004 together.
- Phase 2: T005, T007, T008, T010 together (test files only).
- US1: T015, T018 (after T017), T019 together.
- US3/US4 tests: T025 and T028 together.

## Implementation strategy

1. MVP = Phase 1–2 + US1 + US2: the link preview and a working share sheet.
2. Add US3, then US4; each replaces a placeholder PNG and is verified by its own tests and evidence image.
3. Polish, then the final gate and the evaluator.

## Requirement coverage

| Requirement | Tasks |
|---|---|
| FR-001 three PNGs, sizes, fonts, reused art, SVG marks, ≤ 300 KB | T002, T011–T014, T017, T027, T030 |
| FR-002 disclaimer + domain on every card | T011 (`FinePrint`), T018, T027, T030, T032 |
| FR-003 OG contents, shared selector | T005–T006, T015–T018 |
| FR-004 age-well contents, lastFlip or fallback | T005–T006, T025–T027 |
| FR-005 receipt line items, counts, total, zone, cashier, ET time | T028–T030 |
| FR-006 OG/Twitter meta, absolute URL | T019–T020, T021 (j) |
| FR-007 accessible dialog | T021 (b, c, i), T022, T024 |
| FR-008 download, copy (+fallback), X, LinkedIn | T008–T009, T021 (d–g), T023 |
| FR-009 deterministic, offline | T012 (glyph guard, no network), T013, T014, T031 |
| FR-010 < 20 s | T013 |
| SC-001 inspectors | manual, operator, after deploy (T034 handoff) |
| SC-002 dimensions + disclaimer/domain | T013, T018, T027, T030, T032 |
| SC-003 ≤ 2 taps | T024 |
| SC-004 < 20 s, same output | T013, T014 (manifest), T031 |
| SC-005 keyboard-only | T021 (c), T024 |
