# Research: Corkboard Hero (s2)

Phase 0 of `/speckit-plan`. Every open technical point from the Technical Context is settled here. Each entry has a decision, a rationale and the alternatives that were rejected. Nothing here creates product behavior: where the spec or the PRD settles a point, the entry cites it.

## R1. Which clock drives the caution tape?

- **Decision**: The board's own `asOf` (the schedule slot), passed into a pure helper at build time. The window rule is s1's `isWithinEventWindow(eventAt, now, 48)` from `lib/calendar.ts`: inside means 0 ≤ `at − now` ≤ 48h, inclusive (spec 001, Clarifications). Only `tier: 1` events count.
- **Rationale**: This is deterministic and idempotent (principle 6), and it matches how s1 decides Pending, so the tape and the Pending stamps always agree. The cron rebuilds every 2h, so `asOf` is never more than one slot behind the wall clock. A client-side check would add or remove the tape after hydration. That is a layout shift (CLS budget 0.1), and Lighthouse would measure a different page depending on the day it runs.
- **Alternatives**: The browser clock after hydration was rejected for the CLS reason above. Build-time `new Date()` was rejected because the build time is not the data time (spec edge case: "the page never shows the build time as the data time"), and it would make the build non-idempotent. A copy of the 48h rule in s2 was rejected because it would drift from s1's rule.
- **Dependency**: s1's stub throws until `s1-scoring` merges into `mvp`. The merge order (collisions.md §4) puts s1 first. The builder rebases on `mvp` before the page build and e2e tasks. Unit tests inject a fake predicate, so they don't wait for s1.

## R2. Which clock drives "NEXT DROP SOON"?

- **Decision**: The HTML is rendered at build time with the `nextRefresh` time. A tiny client island (`RefreshChip`) compares the browser clock with `nextRefresh` in `useEffect`. If `nextRefresh` has passed, it swaps the next-drop part to "NEXT DROP SOON". The text decision is a pure function `chipText(asOf, nextRefresh, now)`.
- **Rationale**: The case it guards against (a failed cron, so the previous build keeps being served) only shows up in the visitor's browser. Swapping the text in the same fixed-size chip doesn't move the layout. The first client render matches the server HTML, so there is no hydration mismatch. e2e can drive it with Playwright's `page.clock`.
- **Alternatives**: Build-time-only was rejected because it can never fire: the build always happens before `nextRefresh`. Rendering both strings and toggling them with CSS was rejected because CSS has no clock.

## R3. Time formatting (US Eastern, "ET")

- **Decision**: `Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", ... })` inside pure helpers in `lib/hero.ts`. There are two styles, picked by template:
  - chip style "2:00 PM", the same style for UPDATED and NEXT DROP;
  - event style "Dec 10, 8:30am" (lowercase, no space), as in the tape and the playbook line.
  - Whether an event shows its time is a per-event-id config rule: FOMC shows the date only, CPI and jobs show date and time. This is what makes "Fed decision Dec 9 · CPI Dec 10, 8:30am" come out of data plus config.
- **Rationale**: Node 24 ships full ICU, so no timezone library is needed (collisions.md C1 says a library only "if Intl isn't enough"). The result doesn't depend on the visitor's timezone (spec Assumptions).
- **Alternatives**: Using the event tiles' `display` strings was rejected because it couples the tape to the `fomc`/`cpiDate` tile ids, and `jobs` has no tile. A date library was rejected as an unnecessary dependency and hub churn.

## R4. Gauge and Mascot: Satori-safe SVG that still obeys the token rule

- **Decision**: Both are plain `<svg>` trees using only `<path>`, `<rect>`, `<circle>`, `<ellipse>`, `<line>`, `<polygon>` and `<g transform>`. Colors are presentation attributes (`fill`, `stroke`). There is no `<style>`, `className`, `style`, CSS variables, `clip-path`, `mask`, `filter`, blend modes, `<text>` or `<foreignObject>`. Color values come from a typed token module with the PRD §2 hex values, **`config/tokens.ts` (hub request HR-02)**. A unit test checks that its values match the `@theme` block in `app/globals.css`.
- **Rationale**: Satori turns inline `<svg>` into an image and supports the `transform` attribute ([satori README, CSS table](https://github.com/vercel/satori#css)). CSS variables and classes do not survive that path. Principle 8 forbids ad-hoc hex in components, so the hex values need one reviewed home that both the page and 005's renderer can import. `<text>` is avoided because resvg would need the font inside the SVG. The BEAR/BULL labels and the big number are HTML next to the SVG.
- **Mascot palette**: Only PRD tokens are used. Skin is manila, the couch is zone-2/zone-1, the backdrop is improving, the phone is ink with a highlighter screen, and the outlines are ink. The design's `#FFD9B8` and `#FF8FB1` are not tokens and are dropped (principle 9). Red `pin` appears only as the gauge hub. The spec lists the "red hub" as reused art: it is a push pin.
- **Poses**: Five components in `components/mascot/` (one file per pose plus `Mascot.tsx` as the selector). Each is ≤ 15 KB of serialized markup, which a unit test checks. Only the current pose is imported into the render tree, so only one pose reaches the HTML. "Zzz", "?", rockets and "BUY LMT" are drawn as paths, not text.
- **Proof of reuse**: `tests/unit/hero/satori.test.ts` renders `<Gauge index={45}/>` and every pose through `satori` (layout font: `node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf`, which ships with Next; Satori requires at least one font) and then `@resvg/resvg-js`. It asserts a non-empty PNG. A structural test also walks `renderToStaticMarkup` output and fails on any forbidden tag or attribute.
- **Alternatives**: `currentColor` everywhere was rejected because the art needs several colors. Hex in the components was rejected by principle 8. CSS-variable colors were rejected because Satori can't render them. A separate "card copy" of the art was rejected by collisions.md C9 ("imports them unchanged").

## R5. The needle sweep without breaking Satori safety

- **Decision**: The gauge draws the needle at its final angle with `<g transform="rotate(θ 150 150)">`, where θ = `needleAngle(index)` = `clamp(index, 0, 100) × 1.8` (0 = BEAR, pointing left; 100 = BULL). An optional `needleClassName` prop puts a class on an inner `<g>`. Only the page passes it. A CSS module `components/Gauge.module.css` animates that inner group from `rotate(-θ)` to `0` over 600 ms ease-out, with a small overshoot at 85% (wobble). `transform-box: view-box; transform-origin: 150px 150px` keeps the pivot on the hub. `-θ` is passed as a custom property in a `style` attribute on the inner group, and only when the class is present. The module has `@media (prefers-reduced-motion: reduce) { animation: none }`, and the global reduced-motion rule in `globals.css` is a second guard.
- **Rationale**: The final angle lives in the static markup and is computed at build time (spec Clarifications). Without CSS, or with reduced motion, the needle is already in place. 005 imports `Gauge` without the prop and gets clean SVG.
- **Alternatives**: SMIL `<animateTransform>` was rejected because it ignores `prefers-reduced-motion` and Satori may reject it. A JS animation was rejected because it needs a client component plus a hydration flash. Keyframes in `globals.css` were rejected because the file is hub-owned and a module keeps the animation next to its only user.

## R6. Sticky mobile top bar and the `<header>` landmark

- **Decision**:
  - Preferred, **HR-01**: the hub adds a `Header` slot to `app/page.tsx`, rendered before `<main>`. `components/Header.tsx` returns a fragment: `<MobileTopBar/>`, whose parent is then `<body>`, so it stays sticky for the whole page, followed by `<header>`, which becomes the top-level banner landmark.
  - Fallback until HR-01 lands: `HeroSection` returns a fragment, so the bar's sticky containing block is `<main>`, which holds everything down to the outro. The header renders as `<header>` inside `<main>`, with no banner role, so axe raises no landmark error.
  - In both cases the bar uses `sticky top-0 z-40` and is visible below `md` (768px) only. `html { scroll-padding-top: 4rem }` already exists in `globals.css`.
- **Rationale**: A sticky element only sticks inside its parent box. If the bar sat inside the hero `<div>`, it would scroll away after the caution tape and fail US4 AS1. `overflow-x: clip` on `<main>` doesn't create a scroll container, so sticky still works ([MDN overflow: clip](https://developer.mozilla.org/docs/Web/CSS/overflow#clip)).
- **Alternatives**: `position: fixed` plus a spacer was rejected as more code and a CLS risk. `overflow: hidden` on body was ruled out by the spec.

## R7. One `<h1>` on both layouts

- **Decision**: The torn-paper title is the only `<h1>` ("The Naive Index" as real text, uppercased with CSS, `clamp()` size, wrapping). Below `md` it is visually hidden (`sr-only`), because the PRD §3 mobile order starts with the sticky bar and then the intro. The bar's logo text is `aria-hidden` so screen readers don't hear the name twice. The tagline and chip, which the PRD mobile order doesn't list, move on mobile as follows: the UPDATED time goes into the gauge card label ("PATIENCE-O-METER™ · 2:00 PM ET", as in Mobile.dc.html), and the full chip stays desktop-only.
- **Rationale**: The spec requires one `<h1>` and gives the mobile order. The I0 skeleton test asserts the heading on both projects.
- **Alternatives**: Two `<h1>` elements toggled by CSS was rejected because the spec says one. Making the bar logo the heading was rejected because the spec says the torn title is the `<h1>`.

## R8. The ShareTrigger bridge to 005

- **Decision** (contract in `contracts/share-trigger.md`):
  - `ShareTrigger` is a client component with `variant: "button" | "pill"` and an optional `onOpen`.
  - On click: if `onOpen` is given, it calls it. Otherwise it dispatches a cancelable `window` event `naive:share-open`. If a listener calls `preventDefault()` (005's mounted `ShareSheet`), the trigger stops there. Otherwise it copies `site.url` with `navigator.clipboard.writeText`. It announces "Link copied", or the URL itself if the clipboard is refused, through the single `ShareStatus` live region (`role="status"`, `aria-live="polite"`, `id="share-status"`), which is visible.
  - Both triggers have `aria-haspopup="dialog"` and a size of at least 44×44.
- **Rationale**: `HeroSection` is a server component and can't pass a function to a client child, and 005 must not edit s2 files. The cancelable event lets 005 wire the sheet from its own slot. The `onOpen` prop from the spec still works for direct client use. Using one status region means two triggers don't create two live regions.
- **Alternatives**: React context with a provider in the layout was rejected because it needs a hub edit to `layout.tsx` now, for a consumer that doesn't exist yet. A global mutable registry was rejected because the ordering is fragile.

## R9. Verifying scenarios that need a different board

- **Decision**: The static export renders exactly one board (`data/latest.json`, Dec 8). e2e (`tests/e2e/hero.spec.ts`) covers everything on that page:
  - chip, gauge, verdict, tape, intro, zones, outro, footer;
  - sticky bar, the 320/390/768 overflow and 44px sweep;
  - reduced motion, the sweep and axe;
  - "NEXT DROP SOON" via `page.clock`.
  The data variants are checked as **component render tests** in Vitest. These render `HeroSection`, `CautionTape`, `Gauge` and `Mascot` with `react-dom/server` `renderToStaticMarkup` and modified boards. The variants are:
  - no Tier-1 event within 48h, so no tape (US2 AS2);
  - index 0, 19, 20, 39, 40, 59, 60, 79, 80 and 100 (edge cases);
  - the five poses (US1 AS3, SC-004);
  - a long verdict label;
  - photo null (placeholder);
  - links null (sticker omitted).
  The five-pose screenshots for SC-004 are PNGs rasterized by resvg into `factory/evidence/s2/poses/` when `EVIDENCE=1` is set.
- **Rationale**: Making e2e swap fixtures would need a hub change to `app/board.ts` and five extra production builds per run. Render tests exercise the same components with the same markup.
- **Deviation**: US2 AS2 is labeled "(check: e2e)" in the spec. It is verified by a component render test instead. This is recorded in the plan's Complexity Tracking.
- Test files are `.ts` using `createElement`, because `vitest.config.ts` (hub-owned) includes only `tests/unit/**/*.test.ts`.

## R10. Performance and Lighthouse budget

- **Decision**:
  - The fonts are I0's (`next/font`, latin, swap; only Anton and Inter are preloaded). s2 adds no font and no weight. Space Mono 700, which the design uses, is not loaded: bold mono text uses Inter 600 or plain mono.
  - Client JS is limited to `ShareTrigger`, `ShareStatus` and `RefreshChip`. Everything else is a server component.
  - The polaroid and the photo slot have fixed `aspect-ratio`. The outro photo uses `next/image` with `unoptimized` (static export) and explicit width and height, or the inline SVG placeholder.
  - Shadows use `shadow-[…_var(--color-ink)]` or ink at an opacity, with no filters. One mascot pose is ≤ 15 KB.
- **Gate**: The evaluator runs Lighthouse (collisions.md C14: only the hub or evaluator runs it) on `out/` served at PORT 3002, mobile emulation: Performance ≥ 90, Accessibility ≥ 95, CLS ≤ 0.1. The builder checks proxies before the hand-off: HTML size, the JS chunk list and that no layout shift happens on load (`PerformanceObserver` `layout-shift` sum ≤ 0.1, asserted in e2e).

## R11. Overflow strategy

- **Decision**: The caution tape sits in a wrapper with `overflow-x: clip`. The tape is `width: calc(100% + 2rem)` with `-mx-4` (`sm:-mx-6`) bleed and `-rotate-[1.2deg]`, never `100vw`. Rotated sheets stay inside the `max-w-[1200px]` flow. The torn title uses a `clip-path` polygon on its paper (an arbitrary Tailwind value), and the `<h1>` text uses `clamp(2.5rem, 9vw, 7rem)` and wraps. Sticker links and the zones card wrap with `flex-wrap`. e2e asserts `scrollWidth ≤ innerWidth` at 320, 390 and 768, and checks every visible `a, button` for a box of at least 44×44.

## R12. Contrast rules applied

- Text never sits directly on cork unless it is ≥ 24px bold ink. Section headings sit on paper or ink plates. Text shadow never counts.
- Pairs used:
  - ink on paper, manila, highlighter, improving, zone-3, zone-4 and zone-5;
  - white on bull and zone-1;
  - paper on ink;
  - ink on bear, for the Share button.
- Zone-name chip text: white on zone-1, ink on zone-2 to zone-5. The map lives next to the component, like the Stamp's style map. It is derived from the tokens and is not tuning.
- The design's red "No humans harmed" line becomes ink (red is for pins and yarn only, principle 8).
- axe (wcag2a/aa, 21a/aa) runs in `hero.spec.ts` on both projects.

## R13. Copy sources (SC-005)

- Every string comes from `board` or from `config/site.ts` and `config/zones.ts`. Fixed PRD copy (intro, author copy, disclaimer, FRED notice) is already in `site.ts`. The new strings go through **HR-03**: chip and verdict templates, the caution suffix, the event time rule, the "me, today" caption, BEAR/BULL, the step descriptions, the "How the needle moves" lines, the zones heading and current marker, sticker labels, the share labels and status messages, `outro.photo`, and the gauge aria template.
- Proposed "How the needle moves" lines, based on PRD §6 and spec 001:
  1. "Each signal scores −2 (bear) to +2 (bull)."
  2. "Weighted, summed, mapped to 0–100."
  3. "3–4 bullish = bull confirmed."
  4. "Big event within 48h = Pending."
  5. "Data refreshes every 2h."
  The design's "No humans harmed" is dropped, because human-read signals now exist.
- Mobile outro: the PRD says "short copy", but spec US3 AS3 requires the exact author copy. The same fixed copy is shown at a smaller size, with no truncation.
- "How the needle moves" on mobile: PRD §3's mobile list doesn't name it. It renders just before the zones card, following desktop item 6, because spec US3 has the visitor read it.
- Verdict counts: the Bullish, Improving, Pending and Bearish counts always show, each with s3's `Stamp` word. Neutral shows only when its count is above 0. The Dec 8 fixture has neutral 0, so it matches the design.

## R14. Stamp dependency on s3

- **Decision**: Import `Stamp` from `components/Stamp.tsx` as `<Stamp status={…}/>` (the I0 signature). s3 owns its look, and s3 merges before s2. If s3 changes the props, that is a contract break for s3 to flag. s2 never edits the file.
