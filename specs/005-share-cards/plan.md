# Implementation Plan: Share Cards and Share Sheet

**Branch**: `s5-share` (stream s5, wave 2) | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-share-cards/spec.md`

## Summary

Render three static PNGs from `latest.json` with `satori` → `@resvg/resvg-js` in `scripts/render-cards.tsx` (OG 1200×630, "Did this post age well?" 1200×675, Daily receipt 1080×1080), using flexbox card JSX in `cards/`, vendored OFL TTFs in `assets/fonts/`, token colors from `config/tokens.ts`, and 002's Satori-safe Gauge and mascot poses. A pure, test-first `pickFeaturedSignal` in `lib/featured.ts` picks the `lastFlip` signal or the strongest scored signal and never a never-read one. `app/share-meta.ts` fills the hub slot with absolute OG/Twitter tags (`?v=<asOf date>`). `components/ShareSheet.tsx` fills the hub slot with a native modal `<dialog>` opened by 002's `naive:share-open` event (preventDefault only once open), showing the three cards with Download, Copy link (with a selectable fallback), Post to X and Post to LinkedIn. Copy lives in a new `config/cards.ts`. Rendering runs on `prebuild` (hub request) and is deterministic, offline and idempotent so the pipeline (004) can call it.

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), React 19.3, Node 24 LTS

**Primary Dependencies**: Next.js 16.5.1 (App Router, `output: "export"`), Tailwind CSS 4.3 (PRD §2 tokens only), zod 4.6.7 (`lib/schema.ts`), `satori` 0.64.3, `@resvg/resvg-js` 2.6.2, `tsx` 4.23.15. **No new npm dependencies**: all are already pinned in `package.json` by I0 (collisions C1). New vendored assets: six OFL TTF files plus licences (research R3).

**Storage**: N/A. Reads `data/latest.json`; writes build artifacts `public/cards/{og,age-well,receipt}.png` and `manifest.json` (gitignored, never committed).

**Testing**: Vitest 5 (`tests/unit/cards/*.test.ts`, node env; JSX built with `createElement` or imported from `.tsx` modules, since the hub include glob is `*.test.ts`), Playwright 1.65 (`tests/e2e/share.spec.ts`, desktop 1280 + mobile 390, `PORT=3005`), `@axe-core/playwright` for the open dialog.

**Target Platform**: Static site on Cloudflare Pages; render step on Node 24 (macOS dev, Linux CI and the 004 workflow).

**Project Type**: Static web app (single Next.js project) plus a Node build script.

**Performance Goals**: three cards < 20 s (expected a few seconds), each PNG ≤ 300 KB; Lighthouse Performance ≥ 90, Accessibility ≥ 95 (the sheet loads nothing until opened).

**Constraints**: offline and deterministic rendering; no `className` in card JSX; colors only from `config/tokens.ts`; no @handles; disclaimer and domain on every card; 44px targets; no horizontal scroll at 390px; `prefers-reduced-motion` respected (the sheet has no animation beyond an optional fade disabled under reduced motion); no edits to hub-owned files or to s6's `Evidence.tsx`, `OutroSection.tsx`, `HowItMoves.tsx`.

**Scale/Scope**: 3 cards, 1 dialog, 10 FRs, about 14 new files.

## Constitution Check

*GATE: passed before Phase 0; re-checked after Phase 1 (same result, one Complexity Tracking row).*

| # | Principle | Result | Evidence in this plan |
|---|---|---|---|
| 1 | One-Weekend Scope | Pass | PRD §10 (amended 2026-12-09) moved the cards into the MVP; vertical slice visible as PNGs, head tags and the sheet; 10 FRs; native Web Share stays in `DEFERRED.md`; history images out of scope |
| 2 | Receipts, Not Vibes | Pass | Age-well receipt shows value, `SRC:` and `AS OF`, stale marked as `STALE · date` without opacity; human-read shows note + "READ BY A HUMAN · date", no figure; receipt card has the board `AS OF` and no figures; FRED short notice on all three cards; dates always from the board, never render time (R14) |
| 3 | Configuration, Not Code | Pass (see Complexity Tracking) | All card and sheet copy, sizes, max lengths, URL templates in new `config/cards.ts`; site copy reused from `config/site.ts`; "NEEDED" from config `bullIf` (R8, R9) |
| 4 | Pure, Test-First Math | Pass | `lib/featured.ts` is pure (no I/O, no clock), tests written and seen failing first (Phase 2 before Phase 3); card models in `cards/model.ts` are pure too; Dec 8 golden untouched and re-run by `npm run check` |
| 5 | Static and Zero-Cost | Pass | PNGs rendered at build into `public/` and exported; no route, no runtime, no new service or package; no secret involved |
| 6 | Idempotent Pipeline, Fail Loud, Serve Stale | Pass | Same board → same bytes (R6); manifest skip makes reruns free; invalid board, missing glyph, oversize PNG or no featured signal exit non-zero and write nothing, so the last deploy keeps serving; atomic rename on write |
| 7 | Parody and Honesty Guardrails | Pass | Posts from config (invented types, initials avatars, "Overheard on … · parody"); no handle field exists; tests assert no `@` in card text or share text; disclaimer on every card and in the sheet; no monetization |
| 8 | Accessible Corkboard | Pass | Token colors only (`colors` from `config/tokens.ts` in cards, Tailwind theme in the sheet); every stamp and mark carries its word plus an icon; red only for pins; native modal dialog with label, Escape, 44px Close, focus return; alt text on thumbnails and `og:image:alt`; axe on the open dialog; 390px no horizontal scroll (e2e) |
| 9 | PRD Over Pixels | Pass | "BUSTED" replaced by the status word; the design's "NEEDED < 4.50%" replaced by config copy (R8, HR-4); share sheet built from sticker and paper patterns; full disclaimer added to every card; design's extra meter note dropped |
| 10 | Verification, Independent Inspection, Branch-Scoped Git | Pass | Every scenario's named check has a task (unit/e2e/screenshot/manual); final task runs check, e2e, build; evaluator collects its own evidence and Lighthouse; commits on `s5-share` only; hub changes via `hub-requests.md`; escalated `package.json` change routed to the operator (HR-1) |
| — | Technology & Constraints | Pass | Satori at build time (the `@vercel/og` mention in the constitution names the same engine; R1); Vitest and Playwright; hand-written SVG sparkline; no chart lib |
| — | Left Out | Pass | No DB, auth, server, API route, monetization, dark mode, i18n or chart library |

## Project Structure

### Documentation (this feature)

```text
specs/005-share-cards/
├── spec.md
├── plan.md                 # this file
├── research.md             # Phase 0: R1–R16
├── data-model.md           # Phase 1: inputs, view models, sheet state
├── contracts/
│   ├── render-cards-cli.md # npm run cards (s4 and prebuild call it)
│   └── share-sheet.md      # ShareSheet + share-meta
├── quickstart.md           # Phase 1: validation guide
├── hub-requests.md         # HR-1 … HR-4
├── checklists/requirements.md
└── tasks.md                # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
lib/featured.ts                     # pickFeaturedSignal (pure, test-first)
config/cards.ts                     # NEW: card + sheet copy, specs, max lengths, link templates
assets/fonts/                       # Anton, PermanentMarker, SpaceMono (R, B), Inter (R, SemiBold) .ttf + OFL.txt
cards/
├── model.ts                        # pure: clip, shareText, shareUrl, xIntentUrl, linkedInUrl, cardSpecs, og/ageWell/receipt models, receiptNo, barcode
├── text.ts                         # pure: collectText(element)
├── parts.tsx                       # Satori-safe pieces: CardStamp, MarkIcon, CardSparkline, PinnedPost, Disclaimer, CautionTape strip
├── OgCard.tsx
├── AgeWellCard.tsx
├── ReceiptCard.tsx
└── render.ts                       # loadFonts, renderCards (satori → resvg), missing-glyph guard
scripts/render-cards.tsx            # CLI: parse board, manifest skip, atomic write (contract)
app/share-meta.ts                   # slot: shareMetadataFor(board), shareMetadata
components/ShareSheet.tsx           # slot: client dialog
tests/unit/cards/
├── featured.test.ts
├── config.test.ts
├── model.test.ts
├── meta.test.ts
├── cards-text.test.ts
├── render.test.ts                  # sizes, ≤300 KB, determinism, timing, glyph guard, long labels
├── golden.test.ts + golden.json    # Linux CI only
└── fixtures.ts                     # long-label board, no-flip board, human-featured board, stale board, all-unread board
tests/e2e/share.spec.ts             # dialog, focus, download, copy, fallback, X, LinkedIn, 390px, axe, head tags, evidence
```

Not touched: `app/layout.tsx`, `app/page.tsx`, `app/board.ts`, `config/site.ts`, `lib/schema.ts`, `package.json`, `.github/**`, `components/ShareTrigger.tsx`, `Gauge.tsx`, `Mascot.tsx`, `mascot/**`, `Stamp.tsx`, `Sparkline.tsx`, and s6's `Evidence.tsx`, `OutroSection.tsx`, `HowItMoves.tsx`, `evidence-model.ts` (imported read-only where useful, e.g. `fill`).

**Structure Decision**: single Next.js project; the new top-level `cards/` and `assets/fonts/` folders are the ones collisions §2 already assigns to s5.

## Hub requests

See [hub-requests.md](./hub-requests.md): HR-1 `prebuild` script (escalated, `package.json`), HR-2 `.gitignore` `/public/cards/`, HR-3 collisions §2 ownership of `config/cards.ts`, HR-4 spec AS-3.1 wording (operator). HR-1 and HR-2 block only the e2e and build tasks; everything else proceeds without them (`npm run cards` can be run by hand).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| New config file `config/cards.ts` outside principle 3's listed files | About 40 card and sheet strings plus sizes and max lengths must live in `config/` | Adding them to hub-owned `config/site.ts` means a hub round-trip and a same-wave merge conflict with s6's `site.ledger` request; s1's `config/scoring.ts` is the accepted precedent |
| Card-local `CardStamp` and `CardSparkline` duplicate the look of s3's `Stamp` and `Sparkline` | Satori ignores `className`; those components are Tailwind-styled | Making s3's components Satori-safe edits merged files owned by another stream and risks the page's styling, for no user-visible gain |
