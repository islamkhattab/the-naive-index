# Research: Evidence Board (s3)

Phase 0 output for `/speckit-plan`. Every Technical Context unknown is resolved below. Format: Decision / Rationale / Alternatives.

## R1. Component split and client boundary

- **Decision**:
  - `components/Evidence.tsx` (slot entry, `"use client"`): heading plate, legend, all-stale note, status groups, the mobile "Show all" control and its `role="status"` region.
  - `components/SignalCard.tsx` (`"use client"`): one card, its own `flipped` state, post, front face, back face, the persistent flip button.
  - `components/Stamp.tsx` (no hooks, server-safe): word + token colors + −6° tilt. Shared with 002 (verdict) and 005.
  - `components/StampLegend.tsx` (no hooks): four stamps with counts and the suffix.
  - `components/Sparkline.tsx` (no hooks): hand-written SVG polyline plus the dashed bullish threshold.
  - `components/evidence-model.ts` (new, pure TypeScript, no React): grouping, config lookup, tilt, weight label, date and countdown formatting, threshold derivation, copy interpolation. Unit-tested first.
- **Rationale**: state lives at the smallest scope (one card owns its flip, so flipping changes only that card: principle 8). Pure helpers in a `.ts` file run under the hub's Vitest config (`tests/unit/**/*.test.ts`, node environment) with no JSX transform question. Two small client components keep the JS budget tiny (Lighthouse Performance ≥ 90).
- **Alternatives**: one big client `Evidence` with a `Set` of flipped ids (rejected: every flip re-renders 12 cards and couples cards); helpers inside `.tsx` files (rejected: Vitest include is `*.test.ts` in node env; keeps tests decoupled from React); helpers in `lib/` (rejected: `lib/` is s1-owned and reserved for scoring math).
- **Ownership**: `components/evidence-model.ts` and `tests/unit/evidence/**` are not in the collisions §2 s3 row. Recorded as hub request HR-2 (no other stream touches them; C13 already prescribes `tests/unit/<area>/`).

## R2. Accessible flip (spec Clarifications, session 2026-12-09)

- **Decision**:
  - Card layout: `<article tabindex="-1" aria-labelledby={labelId}>` → pin, post, a "faces" box, then the persistent flip button **outside both faces** (a button inside an `inert` face would itself be inert).
  - Button: `<button type="button" aria-expanded={flipped} aria-controls={backId} aria-label={copy.flipLabel with label}>`. Visible text switches between `copy.flip` and `copy.flipBack`; the `↻` glyph is `aria-hidden`. The accessible name never changes (Clarification). Focus is never moved; no `aria-live`.
  - Faces: both faces sit in one CSS grid cell (`[grid-area:1/1]`) so the card height is the max of the two and nothing jumps. The inactive face gets `inert` (React 19 boolean prop) and `invisible` (visibility hidden) so it is neither tabbable, readable nor hit by axe contrast checks.
  - Back: `<div id={backId} role="region" aria-labelledby={labelId}>` with the highlighter (yellow) background.
  - Motion: crossfade + slight scale using `motion-safe:transition-[opacity,transform,visibility]`. Under `prefers-reduced-motion: reduce` there is no transition class at all (instant swap); `app/globals.css` also clamps durations globally.
- **Rationale**: matches the accepted pattern verbatim; React 19 renders `inert` natively; `motion-safe:` makes the reduced-motion path a structural absence rather than a short duration, which is easy to assert in e2e (`getAnimations()` empty, computed `transition-duration` 0s).
- **WCAG 2.5.3 note**: the fixed accessible name starts with the front's visible text ("Flip: why it matters, <label>"), so label-in-name holds on the front. On the back the visible text differs; the Clarification accepts this in exchange for a stable name, and `aria-expanded="true"` conveys the state. axe's `label-content-name-mismatch` is experimental and not in the tag set the e2e runs.
- **Alternatives**: two buttons (one per face, rejected by the Clarification: the name and focus target change); `<details>` (rejected: no in-place face swap, and the summary must be first); 3D `rotateY` (optional per Clarification; skipped to keep paint cheap and the reduced-motion path trivial).

## R3. Mobile "Show all signals"

- **Decision**: CSS-only collapse. Cards whose global index (after grouping) is ≥ `copy.mobileInitial` (4) get `max-sm:hidden` while `expanded` is false. The control is `sm:hidden`, `min-h-11`, has `aria-expanded` and `aria-controls` pointing at the groups container. On expand, a `useEffect` focuses the first newly shown `<article tabindex="-1">` and the always-mounted `role="status"` region gets "Showing all <n> signals". The control's text becomes "Show fewer"; on collapse focus stays on the control (it never hides) and the status text is cleared.
- **Rationale**: no `matchMedia`, so server HTML and hydrated HTML are identical (no CLS, no hydration warning, Lighthouse friendly). All 12 articles stay in the DOM, so the hub's `skeleton.spec.ts` (`#evidence article` count 12) keeps passing at 390px.
- **Breakpoint**: Tailwind's default `sm` (40rem = 640px). 390px is below it; 1280px is above it.
- **Alternatives**: rendering only 4 cards on mobile via JS media query (rejected: hydration mismatch, layout shift, breaks the skeleton count); `<details>` (rejected: can't focus the first new card).

## R4. Grouping and headings

- **Decision**: group order `bullish, improving, pending, bearish, neutral` (FR-001); inside a group, config order (`signals` array order) for stable output. Each non-empty group renders `<h3>` "Bullish · 2" (from `copy.groupHeading`) followed by its own `ul` grid (`grid-cols-[repeat(auto-fill,minmax(270px,1fr))]`). Card label is the card's heading (`<h4>`). Empty groups render nothing. Group headings stay visible on mobile even when all their cards are collapsed (Clarification: "the grouping tells the story even when cards are hidden"). React keys are signal ids.
- **Rationale**: heading outline H2 (section) → H3 (group) → H4 (card) is valid; the article is labelled by the H4.
- **Alternatives**: one flat grid with sort only (rejected: Clarification requires group subheadings).

## R5. Copy lives in config (principle 3, CLAUDE.md rule 4)

- **Decision**: every UI string the evidence renders comes from config: signal copy from `config/signals.config.ts` (already complete, including `fomc`/`cpiDate` posts), shared labels from `config/site.ts` (`parodyLabel`, `humanReadLabel`, existing), and a new `site.evidence` block (headings, flip labels, legend suffix, status words and names, weight/context/event labels, stale strip, all-stale note, show-all strings, countdown templates, `mobileInitial`, `tiltMaxDeg`). `config/site.ts` is hub-owned, so the block is hub request HR-1 with the exact proposed text.
- **Rationale**: tuning copy must not touch `components/`. `mobileInitial` and `tiltMaxDeg` are tuning values, so they belong in config too.
- **Blocking**: implementation of copy-bearing components depends on HR-1 landing on `mvp` (task T001 gate). Pure helpers and their tests do not.

## R6. Dates and time zone

- **Decision**: pure formatter in `evidence-model.ts`:
  - date-only strings (`asOf`, e.g. `2026-12-07`) → "Dec 7" formatted with `Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" })` (a calendar date has no zone; UTC avoids shifting it);
  - datetimes (`readAt`, `expiresAt`, `nextEventAt`) → "Dec 7" in `America/New_York` (the market's zone; PRD times are ET).
- **Rationale**: explicit `timeZone` makes server (build) and client (hydration) output identical. Fixture result: human-read "READ BY A HUMAN · Dec 7", "Good until Dec 14" (spec's "Dec 8"/"Dec 15" are format examples; the fixture's `readAt` is 2026-12-07T22:00Z = 5pm ET Dec 7).
- **Alternatives**: `toLocaleDateString()` with no zone (rejected: CI runs UTC, visitors don't; mismatch risk).

## R7. Event countdown reference time

- **Decision**: the countdown is computed from `board.asOf` (the schedule slot of the published board) to `signal.nextEventAt`, by a pure `formatCountdown(fromIso, toIso, copy)`:
  - ≥ 24h → "in {d} day(s), {h} h"; ≥ 1h → "in {h} h"; > 0 → "in {m} min"; ≤ 0 → "now"; `nextEventAt` null → no countdown line.
  - Fixture: Fed decision "in 1 day, 0 h"; CPI release "in 1 day, 18 h".
- **Rationale**: principle 4's "pass the clock in" spirit; the page is a static export and the board refreshes every 2h, so the board's own timestamp is the honest "now" (it matches the "as of" the page already shows). No client clock means no hydration mismatch and stable screenshots.
- **Alternatives**: live client countdown with `Date.now()` after hydration (rejected for v1: hydration text swap, flaky screenshots, and a countdown that disagrees with the board's own as-of). Logged as a risk: between refreshes the countdown can lag by up to ~2h.

## R8. Sparkline and the bullish threshold ("wow", accepted)

- **Decision**: `Sparkline` draws `spark` (≥ 2 points; otherwise nothing) as an ink polyline in a fixed `viewBox`, `aria-hidden="true"` (the receipt text already states the value and the BULLISH IF line). The dashed ink threshold comes from a pure `bullThreshold(scoring, latest)`:
  - `bands`: every finite edge between a band with score ≥ 1 and an adjacent band with score < 1; pick the edge nearest the latest spark value.
  - `rules`: numeric `<`/`<=`/`>`/`>=` conditions (on the first input) of rules with score ≥ 1; nearest to latest.
  - `context` (jobs): the nearer edge of `target`.
  - `human`, `event`: `null` (no sparkline at all for these cards).
  - The y-domain is extended to include the threshold so the line is always on the chart.
  - Fixture: yield10 → 4.5, realYield → 2.0, brent → 90, cpi → 3.0, fedPath → 0.5, breakeven10 → 2.0, jobs → 100.
- **Rationale**: thresholds stay in config (principle 3) and are derived, never retyped; distance to the line is readable without color (principle 8). Assumes `spark` uses the same unit as the scoring input (true for every fixture series; documented in data-model.md as a contract assumption for s1/s4).
- **Alternatives**: a new `sparkThreshold` config field per signal (rejected: duplicates the band tables and can drift); a chart library (forbidden in v1).

## R9. Deterministic tilt

- **Decision**: `tiltFor(id, maxDeg)` = FNV-1a 32-bit hash of the id mapped to `[-maxDeg, +maxDeg]` in 0.5° steps; applied as an inline `style={{ rotate: "…deg" }}` (a number, not a color, so principle 8 is untouched). `maxDeg` = `site.evidence.tiltMaxDeg` (2.5, PRD §2 Motion).
- **Rationale**: stable screenshots between runs (spec edge case). Rotation is static, not motion, so reduced motion doesn't change it.
- **Alternatives**: `Math.random()` (non-deterministic); index-based (reorders when statuses change).

## R10. Stamp API (shared with 002 and 005)

- **Decision**: `export function Stamp({ status, size = "md", className }: { status: Status; size?: "sm" | "md" | "lg"; className?: string })`. Renders a `<span>` (never a button) with the config word (`site.evidence.statusWord`), Anton, `-rotate-6`, ink border. Colors: bullish `bg-bull text-white`; improving `bg-improving text-ink`; pending `bg-pending text-ink`; bearish `bg-bear text-ink`; neutral `bg-zone-3 text-ink border-2 border-dashed`. Also exports `STATUS_ORDER`. The I0 `status` prop is kept, so 002's import keeps compiling.
- **Rationale**: one stamp everywhere (collisions C8). 005's Satori cards need inline styles rather than classes; that adaptation is 005's concern (wave 2) and is noted as a risk, not built here.

## R11. Stale, Neutral, all-stale

- **Decision**:
  - Stale receipt (any kind, including expired human readings, since `stale` is computed upstream by 001/004): receipt background switches from `bg-paper` to `bg-zone-3`, `border-2 border-dashed border-ink`, plus a strip at the top: `⚠` (`aria-hidden`) + "STALE · last updated {asOf}". Value and source stay. No `opacity` utility anywhere in the card.
  - Neutral: the Neutral stamp (R10). Stale and Neutral stack.
  - All stale: one note above the groups, "Data delayed: showing the last known receipts", only when every signal has `stale: true`.
- **Rationale**: Clarification (zone-3, no opacity); ink on `#E2D9C3` ≈ 14:1 contrast.

## R12. Human-read and event receipts

- **Decision**:
  - Human-read (`source.kind === "human"`): header row "READ BY A HUMAN · {readAt}"; value line = `display` (the owner's descriptive note) in the body size, not the big-number style; `note` (trend) under it; the 44px source row is "chart ↗" linking `source.url`; small print "Good until {expiresAt}". No sparkline, no figures beyond config copy. BULLISH IF / BEARISH IF stay (they are config copy). The back shows the config reading guide (bullIf/bearIf, why, watchFor).
  - Event (`kind === "event"`): big value = `display` (the date), the countdown line (R7), `note`; weight slot "EVENT"; source row links the calendar if `source.url` exists.
  - Context (`kind === "context"`): weight slot "CONTEXT ONLY" instead of a percentage.
  - Scored: "WEIGHT {weightBp/100}%".
- **Rationale**: spec Session 2026-12-09b and FR-007/FR-010.

## R13. Config/data agreement

- **Decision**: `configFor(id)` throws `Error("Signal <id> is in the board but has no config entry")` during render, which fails `next build` (static export). A unit test asserts every `SignalId` in the fixture has a config entry and every config post passes the guardrails (no `@`, 2-letter initials, `where` is X or Facebook).
- **Rationale**: spec edge case "the build fails loudly".

## R14. Test strategy

- **Unit (Vitest, test-first, `tests/unit/evidence/`)**: `evidence-model.test.ts` (grouping/order, config lookup throw, tilt determinism and bounds, weight label, date formatting, countdown, threshold derivation per scoring kind, copy interpolation); `guardrails.test.ts` (SC-003 over config: no `@`, no photo fields, parody `where`).
- **e2e (Playwright, `tests/e2e/evidence.spec.ts`, `PORT=3003`)** against the static export with the Dec 8 fixture: groups/order, every receipt field and link (SC-001), post anatomy without `@` (SC-003, DOM scan), flip by click and keyboard on two cards (SC-002), `aria-expanded`, focus retention, `inert`, no `aria-live` in cards, reduced motion, 44px targets (SC-004), no horizontal scroll, mobile show-all (focus, status, Show fewer), axe WCAG A/AA.
- **State variants (stale, Neutral, all-stale, expired human reading)**: the fixture contains none, so the same spec file renders `SignalCard`/`Evidence` with variant boards via `react-dom/server` `renderToStaticMarkup`, loads that markup with the built stylesheet from `out/_next/static/**/*.css` through `page.setContent`, then asserts classes/text/computed styles, runs axe `color-contrast`, and writes a screenshot to `factory/evidence/s3-stale.png` (US3.1 "check: screenshot"). Playwright's TS transform resolves the `@/` tsconfig paths.
  - **Fallback** if Playwright can't transform the component imports: a hub request for a variant fixture build (not expected; T005 spikes it first).
- **Lighthouse**: run only by the hub or evaluator (collisions C14). The plan keeps the budget: no images, no new dependencies, two small client components, CSS-only collapse (no CLS), SSR of all content.

## R15. Compatibility with hub-owned tests

- **Decision**: keep exactly 12 `#evidence article` elements and exactly 12 `https://` links inside them (one source row per card; the back face shows the source name as text, not a second link). Nothing in the evidence uses `aria-live` other than the single show-all `role="status"`.
- **Rationale**: `tests/e2e/skeleton.spec.ts` (hub-owned) asserts both counts; no hub request needed.

## Docs consulted

- React 19 `inert` support: https://react.dev/reference/react-dom/components/common (common props list includes `inert`).
- Tailwind v4 variants `motion-safe`, `max-sm`: https://tailwindcss.com/docs/hover-focus-and-other-states
- WAI-ARIA disclosure pattern (`aria-expanded`, `aria-controls`): https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
- WCAG 2.5.3 Label in Name: https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html
