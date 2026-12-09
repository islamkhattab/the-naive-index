# Evaluator hand-off: s2 corkboard hero

Branch `s2-hero`. Run `npm run check`, `PORT=3002 npm run e2e` and `npm run build`, then serve `out/` with `node scripts/serve-out.mjs 3002` for Lighthouse.

## Scenario to check

| Scenario | Check |
|---|---|
| US1 chip, gauge, verdict, share, above the fold | `hero.spec.ts` "header chip", "gauge", "verdict", "share", "above the fold"; `hero.test.ts`, `render.test.ts` |
| US1 five poses | `svg-safety.test.ts`, `satori.test.ts`, `review-r1.test.ts` (TA1); PNGs in `factory/evidence/s2/poses/` (run `EVIDENCE=1 npx vitest run tests/unit/hero/satori.test.ts`) |
| US2 tape text, clipping | `hero.spec.ts` "caution tape"; `render.test.ts` and `review-r1.test.ts` (window edges, no events, tier 2 only) |
| US2 AS2 no tape | Unit only. The static export holds one board, so e2e cannot observe a board with no event in the window (see plan.md Complexity Tracking). |
| US3 intro, zones, outro, footer | `hero.spec.ts` "intro", "zones", "outro", "footer" |
| US4 sticky bar, overflow, targets, motion, axe | `hero.spec.ts` "sticky bar", "overflow and targets at N", "motion", "axe, landmarks and layout shift", "review round 1" |
| Zone and index must agree | `review-r1.test.ts` "SF3": `HeroSection` throws on a mismatched board |

## Known state

- HR-04 (sticker URLs) is open: no stickers render, and the e2e asserts their absence. HR-07 (photo): the cartoon placeholder renders.
- Screenshots: `STREAM=s2 PORT=3002 npm run screenshot` writes `factory/evidence/s2/home-1280.png` and `home-390.png`. Evidence files are gitignored.
- Lighthouse (mobile): Performance 90 or more, Accessibility 95 or more, CLS 0.1 or less. Only the evaluator runs it.
