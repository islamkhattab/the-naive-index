# Implementation Plan: Evidence Board

**Branch**: `s3-evidence` (stream s3, wave 1) | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-evidence-board/spec.md`

## Summary

Replace I0's placeholder evidence slot with the real board: an ink-plated "The evidence" heading, a stamp legend with today's counts, status-grouped grids of pinned parody posts with their receipts, each card flipping in place (one persistent `aria-expanded` button, inert inactive face, crossfade or instant swap under reduced motion) to a yellow "why it matters" back. Receipts cover data, human-read and event variants, a stale treatment and a Neutral stamp on the zone-3 token without opacity, and a sparkline with a dashed bullish threshold derived from the config band tables. On phones the first 4 cards show until "Show all signals". Pure view-model helpers are unit-tested first; behavior is covered by Playwright on the static export at 1280 and 390. All copy comes from config (hub request HR-1).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), React 19.3, Node 24 LTS

**Primary Dependencies**: Next.js 16.5.1 (App Router, `output: "export"`), Tailwind CSS 4.3 (PRD §2 tokens only, default palette removed), zod 4 (contract via `lib/schema.ts`). No new dependencies.

**Storage**: N/A (reads `data/latest.json` through hub-owned `app/board.ts` at build time)

**Testing**: Vitest 5 (`tests/unit/evidence/*.test.ts`, node env), Playwright 1.65 (`tests/e2e/evidence.spec.ts`, desktop 1280 + mobile 390 projects, `PORT=3003`), `@axe-core/playwright`, `react-dom/server` for state-variant rendering inside the e2e spec

**Target Platform**: Static site on Cloudflare Pages; evergreen browsers, 390px phones up

**Project Type**: Static web app (single Next.js project)

**Performance Goals**: Lighthouse Performance ≥ 90 and Accessibility ≥ 95 (desktop and mobile); zero CLS from the evidence section (CSS-only collapse, SSR of every card)

**Constraints**: no ad-hoc hex values (tokens via the Tailwind theme); stale/Neutral without opacity; ≥ 44px targets; no horizontal scroll at 390px; `prefers-reduced-motion` respected; no `@` handles; copy and tuning only in `config/`; no edits to hub-owned files

**Scale/Scope**: 12 cards (9 scored, jobs, 2 event tiles), 5 owned components + 1 pure helper module, 10 FRs

## Constitution Check

*GATE: passed before Phase 0; re-checked after Phase 1 (same result).*

| # | Principle | Result | Evidence in this plan |
|---|---|---|---|
| 1 | One-Weekend Scope | Pass | Vertical slice visible on the page; 10 FRs (≤ 10); override badge stays v1.1 (Out of Scope); no foundation work |
| 2 | Receipts, Not Vibes | Pass | Every card has a source row (link) and "as of"; human-read cards show "READ BY A HUMAN · date", chart link, expiry, no value or sparkline; stale strip on the zone-3 treatment; FRED source names shown on FRED cards (R11, R12) |
| 3 | Configuration, Not Code | Pass | Signal copy from `signals.config.ts`; evidence copy, `mobileInitial`, `tiltMaxDeg` via HR-1 in `site.ts`; thresholds derived from config bands, never retyped (R5, R8) |
| 4 | Pure, Test-First Math | N/A | s3 changes no `lib/` file. Its own pure helpers (`components/evidence-model.ts`) follow the same rules: no I/O, clock passed in (`board.asOf`), tests written first (Phase 2 before Phase 3). Dec 8 golden test untouched and re-run in `npm run check` |
| 5 | Static and Zero-Cost | Pass | Static export only; two small client components; no network, no secrets, no new packages |
| 6 | Idempotent Pipeline, Fail Loud, Serve Stale | Pass | Render-side only: stale data renders as stale; a board signal with no config throws at build (fail loud, R13); the board is still zod-validated by `app/board.ts` |
| 7 | Parody and Honesty Guardrails | Pass | Initials avatars only (no `img`), invented names, "Overheard on X/Facebook · parody", no `@` (config guard test + DOM scan, SC-003); disclaimer stays in the hub footer |
| 8 | Accessible Corkboard | Pass | Tokens only; every stamp carries its word; red only for the pin; flip by keyboard with `aria-expanded`, one card changes; 44px targets; reduced motion = instant swap; no horizontal scroll at 390; axe in e2e; Lighthouse gate handed to the evaluator (R2, R3, R14) |
| 9 | PRD Over Pixels | Pass | PRD §5 ids incl. `hySpread`; no @handle; only the five stamps, Neutral grey (zone-3); missing screens (Neutral, stale, event tile) built from existing card/stamp patterns; design hex values (#999, #444, #B33A00) replaced by tokens |
| 10 | Verification, Independent Inspection, Branch-Scoped Git | Pass | Every scenario's check is implemented (e2e/screenshot); final task runs check, e2e, build; evaluator collects its own evidence and Lighthouse; commits on `s3-evidence` only; hub files via `hub-requests.md` |
| — | Technology & Constraints | Pass | Hand-written SVG sparkline, no chart library; Vitest + Playwright; Tailwind theme |
| — | Left Out | Pass | No DB, auth, chart lib, monetization, dark mode or i18n |

## Project Structure

### Documentation (this feature)

```text
specs/003-evidence-board/
├── spec.md
├── plan.md               # this file
├── research.md           # Phase 0: decisions R1–R15
├── data-model.md         # Phase 1: inputs and view model
├── quickstart.md         # Phase 1: validation guide
├── contracts/
│   └── ui-contract.md    # Phase 1: exports, DOM/ARIA contract
├── hub-requests.md       # HR-1 (site.ts copy, blocking), HR-2 (collisions row)
├── checklists/requirements.md
└── tasks.md              # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
components/
├── Evidence.tsx          # slot entry (replaces I0 placeholder), "use client"
├── SignalCard.tsx        # post + front/back faces + persistent flip button, "use client"
├── Stamp.tsx             # replaces I0 minimal stamp; API-compatible
├── StampLegend.tsx       # new
├── Sparkline.tsx         # new, hand-written SVG
└── evidence-model.ts     # new, pure helpers (HR-2 records ownership)

tests/
├── unit/evidence/
│   ├── evidence-model.test.ts
│   └── guardrails.test.ts
└── e2e/evidence.spec.ts  # fixture page + state variants (stale, Neutral, all-stale, expired human)

# Read-only for s3 (hub/s1-owned): app/page.tsx, app/board.ts, app/globals.css,
# lib/schema.ts, config/signals.config.ts, config/site.ts, tests/e2e/skeleton.spec.ts
```

**Structure Decision**: single Next.js project. s3 touches only its owned components, one new pure module beside them, and its own test files. Integration happens through the existing `Evidence({ board })` slot signature, so `app/page.tsx` is unchanged.

## Phase 0 and Phase 1 outputs

- [research.md](./research.md): flip pattern, mobile collapse, grouping, copy location, dates, countdown reference, threshold derivation, tilt, Stamp API, stale/Neutral, variants, test strategy, hub-test compatibility.
- [data-model.md](./data-model.md), [contracts/ui-contract.md](./contracts/ui-contract.md), [quickstart.md](./quickstart.md).

## Open question for the operator

- **Q1 (legend counts)**: the fixture has 4 Pending cards (fedPath, cpi, fomc, cpiDate) but `verdict.counts.pending` is 2 (event tiles are not counted in the verdict). Default in this plan: the legend shows `verdict.counts` (matches the hero's 2/3/2/3), and each group heading counts its cards ("Pending · 4"). Alternative: the legend counts cards too. It's a one-line change either way. The legend task waits for the answer only if the operator picks the alternative.

## Risks

- HR-1 must land on `mvp` before the copy-bearing components; helpers and their tests can proceed without it.
- Event countdowns are relative to `board.asOf`, so they can lag reality by up to one refresh (~2h) (R7).
- Rendering components inside Playwright for the state variants is spiked first; the fallback is a hub request for a variant-fixture build.
- 005 will need an inline-style variant of `Stamp` for Satori; not built here.

## Complexity Tracking

No constitution deviations. One ownership addition (not a deviation) is routed through the hub:

| Item | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| New `components/evidence-model.ts` outside the collisions §2 s3 list (HR-2) | Pure helpers need a `.ts` module that the hub's Vitest config (`*.test.ts`, node env) can import without a JSX transform | Helpers inside `.tsx` components tie unit tests to React and a JSX transform; helpers in `lib/` would land in s1-owned scoring math |
