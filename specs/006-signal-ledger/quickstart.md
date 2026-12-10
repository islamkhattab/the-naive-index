# Quickstart: validating spec 006

Prerequisites: hub requests HR-1 to HR-3 are **Done** on `mvp` and `s6-ledger` is rebased. Node 24, `npm ci`.

## Unit (offline)
```bash
npm test -- tests/unit/ledger tests/unit/evidence
```
Expect: weight order (fedPath, cpi, spy, yield10 … jobs, fomc, cpiDate), 10 checklist rows, total 100%, the weight-sum throw, the stale and never-read rows, the 4 math lines with `{days}` = 2, every summary ≤ 80 characters.

## End to end (desktop 1280 and mobile 390)
```bash
PORT=3006 npm run e2e -- tests/e2e/ledger.spec.ts tests/e2e/evidence.spec.ts tests/e2e/hero.spec.ts
```
Expect: "By weight" pressed on load; toggle by click, Enter and Space; a flipped card survives; 4 heaviest first at 390; checklist between evidence and outro; rows stack at 390 and 320 with no horizontal scroll; "Read the full math" focuses `#math-title` below the sticky bar; reduced motion jumps instantly; no-JS page shows weight order with disabled toggle; axe clean.

## Full gate
```bash
npm run check && npm run e2e && npm run build
```

## By hand
`npm run build && node scripts/serve-out.mjs 3006`, then open http://127.0.0.1:3006 at 1280 and 390. Lighthouse (mobile) is run by the evaluator only (collisions C14): Performance ≥ 90, Accessibility ≥ 95.
