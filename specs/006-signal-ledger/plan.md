# Implementation Plan: Signal ledger and evidence order

**Branch**: `s6-ledger` (stream s6, wave 2) | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/006-signal-ledger/spec.md`

## Summary

Three additions on the merged wave-1 board, all front end, all derived from config and the board:
1. **Order toggle** in "The evidence": "By weight" (default, every load) and "By trend" (the spec 003 grouping). One keyed grid in both modes, so flipped cards and the mobile "Show all" state survive a switch (research R1).
2. **"The whole checklist"**: a receipt strip in the outro slot, before "Who pinned all this?". Ten rows (9 scored + `jobs`), weight order, each with label, summary, weight, value and as-of, stamp and stale marker; a 100% total that throws at build if the weights drift; and "The math at a glance" (four config lines).
3. **"Read the full math"** link in "How the needle moves" that jumps instantly to the math heading and focuses it, clear of the sticky mobile bar.

The ordering rule (`compareByWeight`) and the checklist model are pure helpers next to the spec 003 view model, written test-first.

## Technical Context

**Language/Version**: TypeScript (strict), Node 24 LTS

**Primary Dependencies**: Next.js 16.5.1 (App Router, `output: "export"`), React 19.3.1, Tailwind 4 (hub theme, PRD §2 tokens only), zod 4.6.7. No new dependency.

**Storage**: none. Order mode is in-page React state; nothing persisted (principle 5).

**Testing**: Vitest (`tests/unit/ledger/**`), Playwright desktop 1280 and mobile 390 (`tests/e2e/ledger.spec.ts`) with `@axe-core/playwright`; Lighthouse by the evaluator only (collisions C14).

**Target Platform**: static export on Cloudflare Pages; evergreen browsers; works without JS (weight order, disabled toggle).

**Project Type**: single Next.js web app (static).

**Performance Goals**: Lighthouse mobile Performance ≥ 90, Accessibility ≥ 95 (SC-004); no layout shift from the toggle (R3).

**Constraints**: no horizontal scroll at 320/390/1280; targets ≥ 44px; theme tokens only, red only for pins; `prefers-reduced-motion` respected; no edits to hub files (hub requests instead) or to s4/s5 files.

**Scale/Scope**: 12 evidence cards, 10 checklist rows, 4 math lines; about 5 component files touched or added.

## Constitution Check

*GATE: checked before Phase 0 and re-checked after Phase 1. Both passes: no violations.*

| # | Principle | Result | How the plan complies |
|---|---|---|---|
| 1 | One-Weekend Scope | Pass | PRD §10 lists the toggle and the checklist (amended 2026-12-09). Visible vertical slice. 10 FRs (limit 10). Preference storage, filters and the override badge stay out (DEFERRED). |
| 2 | Receipts, Not Vibes | Pass | Each checklist value carries "as of <date>" and a visible source link ("FRED DGS10 ↗", which also gives FRED attribution; the human-read chart for human signals; a never-read signal has no link and says "not read yet"); stale rows say STALE in words. No new data fetched; summaries copy no licensed figures. |
| 3 | Configuration, Not Code | Pass | All copy in `site.ledger` and `SignalConfig.summary` (HR-1, HR-2); weights read from `weightBp`; the staleness line is filled from `config/scoring.ts`. Weight-sum guard throws at build (FR-006) on top of the existing config test. |
| 4 | Pure, Test-First Math | N/A (with care) | No `lib/` change. The new ordering and checklist helpers are pure view models in `components/` (no React, I/O or clock) and are still written test-first. The Dec 8 golden test is untouched and must stay green. |
| 5 | Static and Zero-Cost | Pass | Static export only; no storage, cookies, API or new service. |
| 6 | Idempotent Pipeline | N/A | No pipeline, script or workflow change (s4 owns those). The board is still zod-validated at build. |
| 7 | Parody and Honesty | Pass | No posts or names added. The disclaimer is untouched in the footer. No monetization. |
| 8 | Accessible Corkboard | Pass | `aria-pressed` buttons ≥ 44px with the shared focus ring; state shown by words and a glyph, not colour; stamps keep their words; stale marked with a word; checklist is a labelled section with a heading; link focuses its target; no smooth scroll; no horizontal scroll at 320/390/1280; tokens only, red only for the pin dot. |
| 9 | PRD Over Pixels | Pass | Built from existing card, stamp, paper and receipt patterns (no design screen needed, spec Assumptions). Only the five stamps. PRD §3 order respected (evidence → checklist → outro). |
| 10 | Verification and Branch-Scoped Git | Pass | Every scenario names its check and maps to a task; the final task runs check, e2e and build; the evaluator (not the builder) grades, with Lighthouse; commits only on `s6-ledger`, no push. |
| — | Technology & Constraints / Left Out | Pass | No chart library, no new dependency, no server, no storage. |

## Project Structure

### Documentation (this feature)

```text
specs/006-signal-ledger/
├── spec.md
├── plan.md              # this file
├── research.md          # R1–R13
├── data-model.md
├── contracts/ui-contract.md
├── quickstart.md
├── hub-requests.md      # HR-1..HR-4
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
components/
├── evidence-model.ts        # EDIT (s6 owns ordering helpers): compareByWeight, orderByWeight, shared toCard
├── Evidence.tsx             # EDIT (s6 owns the toggle): order state, toggle group, one keyed grid
├── checklist-model.ts       # NEW: checklistModel() pure view model + guards
├── Checklist.tsx            # NEW: the receipt section and "The math at a glance"
├── ChecklistMathLink.tsx    # NEW: client link that scrolls and focuses #math-title
├── OutroSection.tsx         # EDIT (s6 owns): <Checklist board/> before <Outro/>
└── HowItMoves.tsx           # EDIT (s6 owns the link): render <ChecklistMathLink/>
tests/
├── unit/ledger/
│   ├── order.test.ts            # compareByWeight / orderByWeight
│   ├── checklist-model.test.ts  # rows, total, guards, stale/unread, math lines
│   └── config.test.ts           # SignalConfig.array().parse(signals), summaries ≤ 80
└── e2e/
    ├── ledger.spec.ts           # NEW: US1–US3 e2e, edge cases, 320px, axe
    └── evidence.spec.ts         # EDIT: click "By trend" where s3 asserts the old default (HR-4)
```

Not touched: `SignalCard.tsx`, `Stamp.tsx`, `StampLegend.tsx`, `Outro.tsx`, every hub file (requests HR-1..HR-4), every s4 file (`scripts/**`, `.github/workflows/**`, `lib/calendar.ts` etc.) and every s5 file (`ShareSheet.tsx`, `app/share-meta.ts`, `cards/**`, `scripts/render-cards.tsx`).

**Structure Decision**: the existing single Next.js app. Pure view-model helpers live beside spec 003's `evidence-model.ts` in `components/`, because they shape display rows, not the index math in `lib/`.

## Design notes

- **Evidence** (`Evidence.tsx`): `const [mode, setMode] = useState<OrderMode>("weight")`, `const [ready, setReady] = useState(false)` set in `useEffect`. Build `cards` with `orderByWeight` or `groupSignals` per mode. Render `#evidence-groups` as `div.grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-x-6 gap-y-8` with `data-order`. In trend mode, before each group's cards, push `<h3 key={"h-"+status} className="col-span-full …">` (existing heading classes). Card wrappers are `<div key={id}>` carrying the existing `max-sm:hidden` rule from `globalIndex`. `firstHiddenId` uses the flat active list. The toggle sits between the legend (and the all-stale note) and the grid.
- **Toggle styling**: `inline-flex border-2 border-ink` group; each button `min-h-11 min-w-11 px-4 font-display uppercase tracking-wide`; pressed `bg-ink text-paper` with `site.ledger.pressedGlyph` (`aria-hidden`), unpressed `bg-paper text-ink`; `disabled:opacity-100 disabled:cursor-default` so the SSR state still reads (contrast kept).
- **Checklist** (`Checklist.tsx`, server component): section heading in the evidence heading style; a `bg-paper` receipt with ink offset shadow, pin dot, `-rotate-[0.4deg]`, `max-w-3xl`; desktop header row (`aria-hidden`, `max-sm:hidden`); rows `grid` with `sm:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_auto_minmax(0,1.3fr)_auto]` and a two-line mobile grid (`grid-cols-[minmax(0,1fr)_auto]`: label+stamp, summary spanning, value+weight); dashed ink separators; stale rows `bg-zone-3` with dashed border and `⚠ STALE`; total row in `font-display` with a double rule; never-read note in `font-mono text-sm`; footer `h3#math-title` (`tabIndex=-1`, `scroll-mt-16`) and `ol[data-testid=math-lines]`.
- **Link**: `ChecklistMathLink` (`"use client"`) as an inline-flex `min-h-11` underlined `font-display` link at the bottom of the lined note.

## Sequencing

1. Hub applies HR-1, HR-2 and HR-3 on `mvp` (HR-3 in one commit with the `OutroSection` signature); s6 rebases. HR-4 is a record.
2. Tests first for `compareByWeight`/`orderByWeight` and `checklistModel`, then the helpers.
3. Evidence toggle, then the checklist, then the link; e2e alongside each story.
4. Update the two s3 default-order assertions; full gate; screenshots; evaluator.

Merge order for wave 2: 004 → 006 → 005 (collisions §4). s6 shares no file with s4 or s5.

## Complexity Tracking

No constitution violations. One note, not a deviation: principle 4's test-first rule covers `lib/`; s6 applies it to its pure `components/*-model.ts` helpers too.
