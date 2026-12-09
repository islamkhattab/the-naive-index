# Implementation Plan: Corkboard Hero

**Branch**: `s2-hero` (stream s2, wave 1, cut from `mvp`) | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-corkboard-hero/spec.md`

## Summary

Replace the three I0 placeholder slot files (`HeroSection`, `OutroSection`, `Footer`) with the corkboard page around the evidence:

- the torn-paper header with the ET chip and Share button, and the black intro band;
- the hero row: the Patience-o-Meter gauge, the mascot polaroid and the verdict sticky;
- the event caution tape;
- "How the needle moves", the zones card, the outro and the footer;
- a sticky mobile top bar and the PRD §3 mobile order.

All values come from the Dec 8 board and from config. The derivations (needle angle, ET times, chip, tape events, verdict heading, playbook line) are pure helpers in `lib/hero.ts`, written test-first. The Gauge and the five mascot poses are plain token-colored SVG that Satori can render, which a Satori/resvg render test proves for 005. The needle sweeps once on load (CSS module, disabled under reduced motion), and nothing else on the page moves. Verification:

- Vitest helper and component render tests;
- one Playwright file, `tests/e2e/hero.spec.ts`, covering content, sticky bar, 320/390/768 overflow, 44px targets, reduced motion, axe and CLS;
- evaluator Lighthouse (Performance ≥ 90, Accessibility ≥ 95).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), Node 24 LTS, React 19.3

**Primary Dependencies**: Next.js 16.5.1 (App Router, `output: "export"`, `images.unoptimized`), Tailwind 4.3 (theme tokens only), zod 4 (via `lib/schema.ts`). Test-only: `satori` 0.64, `@resvg/resvg-js` 2.6 and `react-dom/server`, all already installed by I0. **No new dependencies.**

**Storage**: N/A. Read-only `data/latest.json` through `app/board.ts`.

**Testing**: Vitest (`tests/unit/hero/*.test.ts`, node env, `createElement` because the hub config only includes `.ts`); Playwright (`tests/e2e/hero.spec.ts`, desktop 1280 and mobile 390 projects, plus explicit 320/768 viewports); `@axe-core/playwright`; Lighthouse through the chrome-devtools MCP, run by the evaluator.

**Target Platform**: A static site on Cloudflare Pages, on evergreen mobile and desktop browsers.

**Project Type**: A single-page static web app (Next.js static export).

**Performance Goals**: Lighthouse mobile Performance ≥ 90, Accessibility ≥ 95, CLS ≤ 0.1. Client JS limited to three small islands (`ShareTrigger`, `ShareStatus`, `RefreshChip`). One mascot pose ≤ 15 KB in the HTML.

**Constraints**:
- Tokens only (no hex in components or CSS). Contrast ≥ 4.5:1. Targets ≥ 44px.
- No horizontal scroll at 320/390/768. Reduced motion respected.
- Gauge and Mascot are Satori-safe.
- s2 never edits the hub-owned files (`app/page.tsx`, `app/layout.tsx`, `app/globals.css`, `lib/schema.ts`, `config/site.ts`, `config/zones.ts`, `tests/e2e/skeleton.spec.ts`) or `components/Stamp.tsx` (owned by s3).
- Previews run on PORT 3002.

**Scale/Scope**: One page, 10 FRs, about 16 components plus 5 pose files, 1 pure helper module.

No NEEDS CLARIFICATION remains. Every open technical point is settled in [research.md](./research.md) (R1–R14).

## Constitution Check

*GATE: passed before Phase 0 and re-checked after Phase 1 design (results below are post-design; no change between the two passes).*

| # | Principle | Result | Evidence in this plan |
|---|---|---|---|
| 1 | One-Weekend Scope | **Pass** | 10 FRs. The visible slice is page sections from PRD §3 items 1–4 and 6–8 plus mobile, all MVP (§10). The history chart and animated mascot transitions stay out (spec Out of Scope) |
| 2 | Receipts, Not Vibes | **Pass** | The chip shows the data's own `asOf`, never the build time (R1, R2). The footer carries the sources line and the FRED notice with its link on every view. Per-signal receipts belong to s3 |
| 3 | Configuration, Not Code | **Pass** | All copy, templates, the event-time rule, zones and links come from `config/site.ts` and `config/zones.ts` (HR-03, HR-04). Colors come from `config/tokens.ts` (HR-02). SC-005 is enforced by render tests that compare the output with config values |
| 4 | Pure, Test-First Math | **Pass** | `lib/hero.ts` has no I/O and no clock: `asOf`, `now` and the window predicate are parameters. Its tests are written first and seen to fail. It reuses s1's `isWithinEventWindow` rather than restating the 48h rule. The Dec 8 golden test is untouched |
| 5 | Static and Zero-Cost | **Pass** | Server components plus three client islands. No API routes, no runtime fetch, no secrets. The clipboard API is local |
| 6 | Idempotent Pipeline, Fail Loud, Serve Stale | **Pass** | Rendering depends only on `latest.json` and config (the tape is clocked by `asOf`), so the same inputs give the same HTML. A missing zone id throws at build. "NEXT DROP SOON" covers a stale build being served (R2) |
| 7 | Parody and Honesty Guardrails | **Pass** | The disclaimer is in the footer on every view. No monetization: e2e asserts no tip, donate, coffee or affiliate text and links. The mascot is an original drawing. The photo is the author's own, or a placeholder with `alt=""` |
| 8 | Accessible Corkboard | **Pass** | Tokens only via Tailwind and `config/tokens.ts`. Red is used only for pins and the gauge hub pin (the design's red text line becomes ink, R12). The zones card marks the current zone with text and `aria-current`. Gauge `role="img"` with the value in its label. Contrast pairs in R12, verified by axe. 44px sweep plus the 320/390/768 overflow e2e. Reduced motion (R5). Lighthouse gates via the evaluator (R10) |
| 9 | PRD Over Pixels | **Pass** | Playbook copy from PRD §4 (not the design's short lines). Sticky mobile bar. Needle and copy computed from data. Off-token design colors (`#FFD9B8`, `#FF8FB1`, `#555`) are dropped. The design footer's "market feed" line is replaced by the PRD sources line |
| 10 | Verification and Branch-Scoped Git | **Pass** (one check-type deviation in Complexity Tracking) | Every acceptance scenario maps to a named check (table below). The final task runs check, e2e and build. Evaluator hand-off with screenshots at 1280/390 and Lighthouse. Commits on `s2-hero` only. Hub files go through `hub-requests.md` |
| — | Technology & Constraints | **Pass** | `next/font` fonts from I0, hand-written SVG, no chart library, Satori reuse proven by test |
| — | Left Out | **Pass** | No DB, auth, i18n, dark mode, chart library or monetization |

### Acceptance scenario → check map
| Scenario | Check | Where |
|---|---|---|
| US1 AS1 chip | e2e (+ unit `chipText`) | hero.spec "header chip" |
| US1 AS2 gauge | e2e (+ unit `needleAngle`) | hero.spec "gauge" |
| US1 AS3 poses | screenshot + unit render | satori.test (EVIDENCE PNGs), render.test |
| US1 AS4 verdict | e2e | hero.spec "verdict" |
| US2 AS1 tape text | e2e (+ unit `tapeText`) | hero.spec "caution tape" |
| US2 AS2 no tape | **unit render** (deviation) | render.test "no tier-1 within 48h" |
| US2 AS3 tape clipped | e2e | hero.spec "overflow and targets" |
| US3 AS1 intro | e2e | hero.spec "intro" |
| US3 AS2 zones | e2e | hero.spec "zones" |
| US3 AS3 outro | e2e (needs HR-04) | hero.spec "outro" |
| US3 AS4 footer | e2e | hero.spec "footer" |
| US4 AS1 sticky | e2e (mobile) | hero.spec "sticky bar" |
| US4 AS2 overflow + 44px | e2e @ 320/390/768 | hero.spec "overflow and targets" |
| US4 AS3 reduced motion | e2e | hero.spec "motion" |
| US4 AS5 contrast | e2e (axe + cork-text walk) | hero.spec "axe" |
| US4 AS4 Lighthouse | lighthouse (evaluator) | quickstart §6 |
| SC-001 above the fold | e2e (desktop) | hero.spec "above the fold" |
| SC-004 five poses | screenshot | factory/evidence/s2/poses |
| SC-005 no hard-coded copy | unit render | render.test compares with config |
| Edge cases (index 0/100, boundaries, SOON, long label, photo slot, share fallback) | unit + e2e | hero.test, render.test, hero.spec "header chip"/"share" |

## Project Structure

### Documentation (this feature)

```text
specs/002-corkboard-hero/
├── spec.md
├── plan.md               # this file
├── research.md           # R1–R14
├── data-model.md         # inputs + lib/hero.ts helpers
├── quickstart.md         # validation run guide
├── contracts/
│   ├── share-trigger.md  # ShareTrigger/ShareStatus contract for s5
│   └── svg-art.md        # Gauge/Mascot Satori-safe contract for s5
├── hub-requests.md       # HR-01 … HR-07
├── checklists/requirements.md
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

```text
lib/
└── hero.ts                     # NEW pure display helpers (HR-06 ownership)

components/
├── HeroSection.tsx             # REPLACE slot: [fallback bar+header] intro, hero row, caution tape, ShareStatus
├── OutroSection.tsx            # REPLACE slot: HowItMoves + Zones + Outro
├── Footer.tsx                  # REPLACE slot: disclaimer, sources, FRED notice
├── Header.tsx                  # torn title <h1>, tagline, RefreshChip, ShareTrigger (HR-01 slot)
├── MobileTopBar.tsx            # sticky black bar, logo (aria-hidden), SHARE pill (<md only)
├── RefreshChip.tsx             # "use client": UPDATED/NEXT DROP, SOON after nextRefresh
├── ShareTrigger.tsx            # "use client": ShareTrigger + ShareStatus (contract)
├── IntroBand.tsx               # black band: intro (desktop) / introShort (mobile) + 4 steps
├── Gauge.tsx                   # Satori-safe SVG
├── Gauge.module.css            # needle sweep keyframes + reduced-motion off
├── PatienceMeter.tsx           # pinned sheet: label, Gauge, BEAR/BULL, number, zone chip, playbook
├── Mascot.tsx                  # pose selector (Satori-safe)
├── mascot/
│   ├── poses.ts                # ZoneId → pose component
│   └── PhoneFaceDown.tsx, Doomscrolling.tsx, TabsOpen.tsx, LimitOrder.tsx, PostingRockets.tsx
├── Verdict.tsx                 # mascot polaroid ("me, today") + yellow sticky; mobile: one card with avatar
├── CautionTape.tsx             # role="note", stripes aria-hidden, clipped wrapper; null when no events
├── HowItMoves.tsx              # lined-paper note
├── Zones.tsx                   # manila card, current zone marked by text + aria-current
├── Outro.tsx                   # photo polaroid / CulpritPlaceholder, author copy, sticker links
└── CulpritPlaceholder.tsx      # cartoon SVG placeholder (alt="")

tests/
├── unit/hero/
│   ├── hero.test.ts            # lib/hero.ts helpers (written first)
│   ├── zones.test.ts           # zones cover 0–100, boundaries map correctly
│   ├── svg-safety.test.ts      # tags/attrs/token colors/≤15 KB
│   ├── satori.test.ts          # satori → resvg PNG; EVIDENCE=1 writes PNGs
│   └── render.test.ts          # renderToStaticMarkup variants + SC-005 copy-from-config
└── e2e/hero.spec.ts            # Playwright, desktop + mobile projects

public/culprit.*                # optional, operator asset (HR-07)
```

**Structure Decision**: The existing Next.js single-project layout. s2 adds components under `components/` (slot entries plus section components), one pure module `lib/hero.ts`, and tests under `tests/unit/hero/` and `tests/e2e/hero.spec.ts` (collisions.md C13 convention). Hub-owned files change only through `hub-requests.md`.

### Layout notes (guidance for the builder)
- **Breakpoints**:
  - below `md` (768px): mobile order and the sticky bar;
  - `md`–`lg`: the hero row wraps (gauge full width, then mascot and verdict side by side);
  - `lg`+ (≥ 1024px): a 3-column hero row (gauge ~1.8fr, polaroid ~220px, sticky ~260px), so the hero fits in 1280×800 (SC-001).
- **Mobile order** (PRD §3), from DOM order plus `md:` utilities, with no CSS `order` that would split the reading order from the visual order:
  1. bar;
  2. intro (short);
  3. gauge card (label shows "PATIENCE-O-METER™ · 2:00 PM ET");
  4. verdict card with the mascot as an 84px avatar (the same single pose instance, restyled);
  5. tape;
  6. [evidence, s3];
  7. how-it-moves;
  8. zones;
  9. outro (80px photo);
  10. footer.
- **Rotations**: the static `rotate-*` utilities (±0.8–4°) are decorative and never animated.
- **Tape**: a wrapper with `overflow-x-clip`, and the tape at `w-[calc(100%+2rem)] -mx-4`, never `100vw` (R11).

## Phase 0 / Phase 1 outputs
- Phase 0: [research.md](./research.md). All unknowns are resolved.
- Phase 1: [data-model.md](./data-model.md), [contracts/share-trigger.md](./contracts/share-trigger.md), [contracts/svg-art.md](./contracts/svg-art.md), [quickstart.md](./quickstart.md).
- The agent context file (`CLAUDE.md`) is hub-owned and gets no s2 change.

## Dependencies and order
1. Hub: HR-02 (tokens) and HR-03 (copy) before the component phases. HR-05 before e2e goes green. HR-01 is optional (fallback exists). HR-04 is needed for the three-sticker assertion.
2. Streams: `s1-scoring` (real `isWithinEventWindow`) and `s3-evidence` (`Stamp`) merge first (collisions.md §4). s2 rebases on `mvp` before running the build and e2e. Unit tests do not wait (the predicate is injected).

## Risks
- **Hub latency**: HR-02/03/05 block the component and e2e phases. Mitigation: Phases 1–2 (helper TDD) need only the existing config.
- **Satori acceptance of the SVG subset**: proven early (Phase 3 Gauge tests) before the page work.
- **Turbopack's `*.css` rule** runs the Tailwind loader on `Gauge.module.css`. If the module fails to compile, the fallback is a hub request for the keyframes in `globals.css`.
- **SC-001 fit** at 1280×800 with the intro band above the hero row: compact sizes are planned (title `clamp`, intro at 18px, gauge ≤ 300px tall), and e2e asserts the y-positions.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| US2 AS2 ("no caution tape") is verified by a Vitest component render test, not e2e as the spec labels it (principle 10: each scenario names its check) | The static export renders exactly one board (Dec 8, events inside 48h), so e2e can't observe a no-event board | A fixture-swap env var in `app/board.ts` plus extra production builds per e2e run was rejected: it adds a hub change and several more builds for one boolean branch. The render test runs the real `HeroSection` |
| New pure module `lib/hero.ts`, beyond the four lib files the constitution names | The display derivations (ET formatting, tape selection, the chip SOON rule) are rules that need tests first and an injected clock | Keeping them inside components was rejected: they can't be unit-tested without rendering and would invite clock reads in components. The module follows principle 4 in full |
