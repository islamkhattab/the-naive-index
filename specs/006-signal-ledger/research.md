# Research: Signal ledger and evidence order (spec 006)

Every decision below was taken against the code merged on `mvp` from wave 1 (specs 001, 002, 003). No NEEDS CLARIFICATION remains.

## R1. Keeping flip state when the order changes (FR-003)
- **Decision**: render `#evidence-groups` as **one keyed container in both modes**. Its direct children are the card wrappers (`key = signal.id`) and, in "By trend" only, the group headings (`key = "h-" + status`, full grid width). Switching mode only reorders keyed siblings, so React keeps every `SignalCard` instance and its own `flipped` state. `SignalCard.tsx` is not edited.
- **Rationale**: React preserves component state for keyed children that move within the same parent (react.dev, "Preserving and Resetting State": https://react.dev/learn/preserving-and-resetting-state#resetting-state-with-a-key). Today's tree (`section > ul > li` per status) would remount every card on a mode switch and drop its flip.
- **Container element**: a `<div>` grid, not `<ul>`. Headings are not allowed as direct children of a list (axe `list` rule), and each card is already an `<article>` with its own name, so the list semantics add nothing. Group headings stay `h3` inside `#evidence-groups`, so the spec 003 checks on `#evidence-groups h3` still hold in "By trend".
- **Alternatives rejected**: lifting `flipped` into `Evidence` (needs an edit to s3's `SignalCard.tsx`, which s6 doesn't own, and changes its public props); CSS `order` (visual order would differ from focus and reading order, WCAG 1.3.2 / 2.4.3).

## R2. Weight order rule (FR-002, SC-001)
- **Decision**: one pure comparator in `components/evidence-model.ts`: `weightBp` descending, then index in `config/signals.config.ts`. Weight-0 tiles (`jobs`, `fomc`, `cpiDate`) fall last naturally, in config order. Both the evidence and the checklist use it, so they can't disagree.
- Dec 8 result: fedPath, cpi, spy (15%) · yield10, breakeven10, realYield, brent, aiTrade (10%) · hySpread (5%) · jobs, fomc, cpiDate. The 4 heaviest on mobile are fedPath, cpi, spy, yield10.
- `globalIndex` (which drives the mobile "first 4") is assigned in the active mode's order, so "By weight" hides cards 5+ by weight and "By trend" keeps the spec 003 behaviour.

## R3. The toggle without JavaScript (edge case)
- **Decision**: the server-rendered HTML is the "By weight" order. The two buttons render `disabled` until the client has hydrated (a `useEffect` sets `ready`), then become live. Disabled buttons are announced as unavailable and can't be activated, which meets "not shown as working controls" without a layout shift (hiding and then showing would move the cards and cost CLS).
- **Alternatives rejected**: `hidden` until mount (layout shift on every load); `<noscript>` styles (extra CSS path for a corner case).

## R4. Toggle semantics (US1-5)
- **Decision**: a `role="group"` labelled by config copy (`site.ledger.orderLabel`) holding two `<button type="button" aria-pressed>`. Pressed shows inverted ink/paper plus an `aria-hidden` check glyph, so the state is not carried by colour; the words are the labels. Each is `min-h-11 min-w-11`. The shared `:focus-visible` ring in `app/globals.css` applies.
- Activating the already-pressed button does nothing. Focus is never moved (the buttons stay mounted, and nothing calls `focus()`), which satisfies "focus stays on the toggle".
- **Alternative rejected**: a radio group (`role="radiogroup"`): the spec names `aria-pressed` buttons, and arrow-key radio behaviour is heavier than needed for two options.

## R5. Checklist markup (US2-1, US2-4)
- **Decision**: an ordered list (`<ol>`) of rows inside a `<section aria-labelledby="checklist-title">`. A visual column header row (`aria-hidden="true"`, desktop only) names the columns; each `<li>` reads as one line in DOM order: label, summary, weight, value with as-of, stamp word, stale marker. Rows are CSS grid: desktop is one line of five columns; below `sm` each row stacks into two lines (label + stamp, then value + weight) with the summary under the label, and every cell has `min-w-0 break-words`.
- **Rationale**: a `<table>` would read best on desktop, but changing `display` on `tr`/`td` to stack at 390px removes table semantics in some engines, and the spec asks for the stacked receipt line. A list keeps one semantic model at every width.
- **Alternative rejected**: two markups (table on desktop, list on mobile): duplicate DOM, double the tests.

## R6. Total and the weight-sum guard (FR-006, SC-003)
- **Decision**: `checklistModel()` sums `weightBp` over the rows whose board `kind` is `scored`, and **throws** when the sum isn't 10000. The page is prerendered at `next build`, so a bad config fails the build (the same pattern `HeroSection` uses for a zone mismatch). The total label renders `sum / 100` + "%", not a hard-coded 100.
- The existing hub test `tests/unit/contract/fixture.test.ts` already asserts 10000 bp; s6 adds its own unit test that the model throws on a broken config, so the guard on the rendered table is tested where it lives.

## R7. Row values and the never-read and stale states (US2-1, US2-3, edge cases)
- Rows come from the config (every entry whose `scoring.kind` isn't `event`) joined to the board by id. A config row missing from the board throws (build fails), like `configFor` today.
- Value: the board's `display` string plus `as of <date>` from `formatDate(asOf)` (spec 003 helper, `site.evidence.asOf`). Never read (`asOf === null`): `site.evidence.notReadYet` replaces both, the stamp is whatever the board says (Neutral for a never-read signal) with its word, and the weight still shows.
- Stale: mirrors the card. Never read wins over stale (the card does the same); otherwise `stale === true` adds the `⚠` glyph plus the word from `site.ledger.stale` and the zone-3 dashed treatment. Never colour alone.
- The never-read note on the total row shows **only when at least one scored row is never read**, as the spec's edge case describes. The math footer states the same rule every time.
- Human-read rows show the human note (`display`) as their value; it wraps.
- Receipts (principle 2, CLAUDE.md rule 6): each value cell ends with a visible source link, `site.evidence.sourceRow` filled with the board `source.name` ("FRED DGS10 ↗", which is also the per-value FRED attribution), to `source.url`, `min-h-11`, as on the card's receipt row. A never-read human signal has `url: null`, so it renders plain "not read yet" text, as its card does.

## R8. "Read the full math" link and focus (US3-2, US3-3)
- **Decision**: a small client component `components/ChecklistMathLink.tsx`, rendered at the end of the `HowItMoves` note. It is a real `<a href="#math-title">` (works without JS). On click it calls `preventDefault`, `target.scrollIntoView({ block: "start" })` with the default instant behaviour, `target.focus({ preventScroll: true })`, and `history.replaceState` with the hash. The heading has `tabIndex={-1}` and `scroll-mt-16`.
- **Rationale**: following a fragment does not reliably move `document.activeElement` to a non-focusable heading, and the spec requires focus on it. `scroll-margin-top` on the target (plus the hub's existing `scroll-padding-top: 4rem`) keeps it clear of the 390px sticky bar. No smooth scrolling is used at all, so reduced-motion users always get an instant jump; `app/globals.css` also forces `scroll-behavior: auto` under `prefers-reduced-motion`.
- MDN: `Element.scrollIntoView` (https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollIntoView), `HTMLElement.focus` `preventScroll` (https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/focus), `scroll-margin-top` (https://developer.mozilla.org/en-US/docs/Web/CSS/scroll-margin-top).
- **Alternative rejected**: smooth scroll for users without the preference: extra code for no requirement.

## R9. Getting the board into the outro slot
- `app/page.tsx` (hub-owned) renders `<OutroSection />` without props. The checklist needs the board. **Decision**: hub request HR-3 changes the call to `<OutroSection board={board} />`, matching every other slot. `OutroSection` gains a `board: Latest` prop.
- **Alternative rejected**: importing `@/app/board` inside `OutroSection`: it works, but hides a data dependency from the shell and breaks the slot pattern every other stream uses.

## R10. The `summary` field and its validation
- `lib/schema.ts` is hub-owned; HR-1 adds `summary: z.string().min(1).max(80).optional()` and a refinement that requires it on every config whose `scoring.kind` isn't `event`. The config file uses `satisfies` (types only), so s6 adds a unit test that runs `SignalConfig.array().parse(signals)`, and `checklistModel()` throws if a row has no summary or one over 80 characters, so the build can't ship a missing line.

## R11. Math footer copy that can't drift from the engine (FR-007)
- The four lines are config copy (`site.ledger.mathLines`). The staleness line is a template with `{days}`, filled from `config/scoring.ts` `scoring.staleTradingDays` (2), so changing the window changes the sentence. A unit test asserts four lines, the order (scoring, index, verdict, staleness) by keywords, and that the filled staleness line contains the configured number.

## R12. Visual language (frontend-design guidance, no new language)
- The receipt reuses existing patterns only: `bg-paper` with the ink offset shadow `shadow-[4px_4px_0_var(--color-ink)]`, a red pin dot (`bg-pin`, pins only) like the cards, dashed ink rule lines between rows (`border-dashed border-ink`), `font-mono` for numbers, `font-display` uppercase for labels, the `Stamp` component at `sm`, the section heading treatment from "The evidence" (`bg-ink font-marker text-paper`), and the stale `bg-zone-3` dashed treatment. A slight static tilt (`-rotate-[0.4deg]`) like the outro note. No new tokens, no hex values, no animation.

## R13. Tests that encode the old default
- s3's `tests/e2e/evidence.spec.ts` asserts the trend grouping on load (`#evidence-groups h3` headings, 4 visible headings on mobile). s6 changes the default, so those assertions get one extra step: click "By trend" first. The unit tests for `groupSignals` are unchanged because its signature and output stay the same. HR-4 records this in the collision table.
