# Collision analysis: streams s1–s5

Run across the five specs before any stream starts. It covers where streams could collide, who owns which file, the order of shared work, and the merge plan. Builders and planners receive §2 in their brief.

## 1. Collision map
| # | Hotspot | Touched by | Risk | Resolution |
|---|---|---|---|---|
| C1 | `package.json` and the lockfile | all | Certain conflicts; uncontrolled dependencies | **Hub-owned.** I0 installs every known dependency up front: Vitest, Playwright, `@axe-core/playwright`, zod, `satori`, `@resvg/resvg-js`, `wrangler` (dev) and a timezone library if `Intl` isn't enough. Streams request anything else in `hub-requests.md` |
| C2 | `lib/schema.ts` (zod `Latest`, `History`, config types) | 001 writes the board, 002/003/005 read it, 004 writes it | Contract drift between producer and consumers | **Hub-owned contract**, created in I0 from PRD §7 plus what 001 needs (`neutral` count, override `setAt`). Changes go through a hub request; the hub then rebases the affected streams |
| C3 | `data/latest.json` (Dec 8 fixture) and `data/fixtures/*` | 001 creates the golden data, 002/003/005 render it | Two different "fixtures" | I0 commits a hand-built Dec 8 `latest.json` that matches the golden values. 001 must reproduce it **byte for byte** from readings; its golden test asserts equality |
| C4 | `config/signals.config.ts` | 001 (bands, weights), 003 (copy, avatar colors), 005 (labels) | Concurrent edits | I0 writes the full PRD copy, posts, avatar colors and placeholder bands. **001 owns the bands, weights and `affectedBy`.** Copy fixes from 003/005 go through hub requests |
| C5 | `config/zones.ts`, `config/site.ts`, `config/events.2026-2027.json`, `config/holidays.json` | 001, 002, 004 | Low | I0 writes them with the PRD content. 001 owns events and holidays; the hub owns zones and site |
| C6 | `app/page.tsx` and `app/layout.tsx` | 002, 003, 005 | Certain conflicts | **Hub-owned shell** with named slots. 002 fills the hero and outro slots, 003 the evidence slot, 005 the share-sheet and meta slots. Streams edit only their own components |
| C7 | Tailwind theme, `app/globals.css`, `next/font` setup | all UI | Token drift, ad-hoc hex values | **Hub-owned**, built in I0 from PRD §2. A missing token is a hub request |
| C8 | Stamp component (word, color, tilt) | 003 (cards, legend), 002 (verdict counts), 005 (cards) | Three different stamps | **003 owns `components/Stamp.tsx`.** I0 provides a minimal version so 002 can render before 003 merges |
| C9 | Gauge and Mascot SVGs | 002, reused by 005 | Divergent art; Satori incompatibility | **002 owns them** and authors them as plain SVG: paths and rects, color props, no `<style>`, classes, CSS variables, clip-path or filters. 005, in wave 2, imports them unchanged; any other need goes through a hub request to 002 |
| C10 | Share trigger (desktop and mobile) | 002 renders it, 005 wires the sheet | Overlap | 002 exports `ShareTrigger` (≥ 44px, `aria-haspopup="dialog"`, `onOpen` prop, copy-link fallback with a `role="status"` region). 005 mounts `ShareSheet` once in a layout slot, wires `onOpen` and reuses the status region |
| C11 | `scripts/build-data.ts` | 001 (fixture mode), 004 (live mode) | Same file, different waves | 001 creates it (fixture mode). 004 adds live mode on top after 001 has merged |
| C12 | `.github/workflows/*` | I0 (CI), 004 (refresh, deploy) | Escalated paths | I0 writes `ci.yml`. 004 adds `refresh.yml`. Both are escalated to the operator |
| C13 | `playwright.config.ts`, `vitest.config.ts` | all | Shared config | Hub-owned. Tests go under `tests/unit/<area>/` and `tests/e2e/<area>.spec.ts`, one folder per stream |
| C14 | Runtime ports and Lighthouse | parallel worktrees | Port clashes; noisy audits | Each stream uses `PORT` s1=3001 … s5=3005 for preview. Only the hub or evaluator runs Lighthouse, one at a time |

## 2. File ownership
| Owner | Files |
|---|---|
| **Hub** | `config/tokens.ts` (+ its contract test), `package.json` and lockfile, `next.config.*`, `tsconfig.json`, `tailwind`/`postcss` config, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `lib/schema.ts`, `data/latest.json` (fixture), `config/zones.ts`, `config/site.ts`, `playwright.config.ts`, `vitest.config.ts`, `.github/workflows/ci.yml`, `.claude/**`, `factory/**`, `docs/factory/**` |
| **s1 scoring** | `lib/score.ts`, `lib/status.ts`, `lib/verdict.ts`, `lib/calendar.ts`, `lib/history.ts`, `lib/board.ts`; in `config/signals.config.ts`: bands, weights and `affectedBy`; `config/scoring.ts` (verdict thresholds and labels, event copy, staleness windows); `config/events.2026-2027.json`, `config/holidays.json`, `config/overrides.json`; `scripts/build-data.ts` (fixture mode); `data/fixtures/**`; `tests/unit/scoring/**` |
| **s2 hero** | slot entries `components/HeroSection.tsx`, `components/OutroSection.tsx`, `components/Footer.tsx`; `components/Header.tsx`, `IntroBand.tsx`, `Gauge.tsx`, `Mascot.tsx` (5 poses), `Verdict.tsx`, `CautionTape.tsx`, `HowItMoves.tsx`, `Zones.tsx`, `Outro.tsx`, `Footer.tsx`, `MobileTopBar.tsx`, `ShareTrigger.tsx`, `Gauge.module.css`, `components/mascot/**`, `RefreshChip.tsx`, `CulpritPlaceholder.tsx`; `lib/hero.ts` (pure display helpers, clock injected); `public/culprit.*`; `tests/unit/hero/**`, `tests/e2e/hero.spec.ts`; `factory/evidence/s2/**` |
| **s3 evidence** | slot entry `components/Evidence.tsx`, `SignalCard.tsx`, `Stamp.tsx`, `StampLegend.tsx`, `Sparkline.tsx`, `components/evidence-model.ts` (pure view-model helpers); `tests/unit/evidence/**`, `tests/e2e/evidence.spec.ts` (also writes `factory/evidence/s3-*.png`) |
| **s4 pipeline** | `scripts/fetch.ts`, `scripts/readings/**`, `scripts/schedule.ts` (`shouldRun`, which uses 001's calendar helpers), live mode in `scripts/build-data.ts`, `.github/workflows/refresh.yml` (one workflow: build, Pages direct upload, data-branch commit), `tests/unit/pipeline/**`, `tests/fixtures/sources/**`; `config/pipeline.ts`, `data/readings.json` and `data/releases.json` (s4 HR-1) |
| **s5 share** | slot entries `components/ShareSheet.tsx` and `app/share-meta.ts` (OG/Twitter metadata merged into the layout); `scripts/render-cards.tsx`, `cards/**` (flexbox card JSX), `assets/fonts/*.ttf`, `lib/featured.ts` (`pickFeaturedSignal`), `components/ShareSheet.tsx`, the meta export in a hub-approved slot, `tests/unit/cards/**`, `tests/e2e/share.spec.ts`, `config/cards.ts` (card layout and copy, s5 HR-3) |
| **s6 ledger** (wave 2, spec 006) | the order toggle inside `components/Evidence.tsx` (s3 merged, s6 owns the edit) and `components/evidence-model.ts` ordering helpers; new `components/Checklist*.tsx`, placed in `components/OutroSection.tsx` before `Outro` (s2 merged, s6 owns the edit); the "Read the full math" link in `components/HowItMoves.tsx`; `tests/unit/ledger/**`, `tests/e2e/ledger.spec.ts`. Hub requests: a `summary` field on the signal config schema and its copy, new `site.ledger` copy keys, PRD done. Doesn't touch s4 or s5 files. Updates `tests/e2e/evidence.spec.ts` where it assumes the trend default (clicks 'By trend' first); no other s3 test edits |

A stream that needs to change a file it doesn't own adds a numbered entry to `specs/00N-*/hub-requests.md` explaining what to change and why, and doesn't edit the file.

## 3. Shared work on `mvp` (I0, hub), in order
1. Scaffold with `create-next-app`: TypeScript strict, App Router, Tailwind, ESLint, `output: "export"`, exact pins, Node 24.
2. Tokens and fonts: the PRD §2 palette, the zone colors, Anton, Permanent Marker, Space Mono and Inter via `next/font`, and the cork background utility.
3. Tooling: Vitest, Playwright (desktop project plus a 390px project), and the scripts `check`, `e2e`, `screenshot` and `typecheck`.
4. Contract:
   - `lib/schema.ts`;
   - `data/latest.json` (the Dec 8 fixture);
   - typed `config/*` with the full PRD copy and placeholder bands;
   - stub `lib/*` functions with failing tests.
5. Shell: `app/layout.tsx` and `app/page.tsx` with slots; a minimal `Stamp`; a corkboard background rendering the fixture.
6. CI: `ci.yml` runs check, e2e and build on PRs to `mvp` and `main`.
7. Wire the factory: hooks in `.claude/settings.json`; factory permissions.
8. First deploy to Cloudflare Pages. **Operator gate:** your account and the Pages project.

### I0 as built (2026-12-09)
- Slots: `app/page.tsx` renders `Header` (before `<main>`, s2 HR-01), `HeroSection`, `Evidence`, `OutroSection`, `Footer` and `ShareSheet`; `app/layout.tsx` merges `shareMetadata`. I0 ships placeholder versions that render the fixture; each stream replaces its own slot files.
- The board is loaded and validated at build time in `app/board.ts` (hub-owned).
- Theme: Tailwind's default palette is removed (`--color-*: initial`), so only PRD §2 tokens exist.
- `data/latest.json` (Dec 8), `data/history.json` (`[]`) and `data/human.json` (all null) are committed on `mvp` as fixtures; the pipeline overwrites them from the `data` branch at deploy.
- Fixture readings that differ from the design so they land in 001's starting bands: breakeven 2.05% (+1), CPI 4.1% rising (−1).

## 4. Merge plan
- Streams branch from `mvp` and merge back into `mvp`, through `scripts/factory-merge.sh` only.
- Wave 1: `s1-scoring` → `s3-evidence` → `s2-hero`.
  - s1 goes first because it replaces the stubs and proves the fixture.
  - s3 goes before s2 because s2's verdict uses s3's `Stamp`.
- Wave 2 branches from `mvp` after wave 1 is merged: `s4-pipeline`, `s5-share` and `s6-ledger` build in parallel; merge order 004 → 006 → 005.
- After each merge, the streams still waiting rebase onto `mvp`, then the evaluator re-runs on the rebased branch.
