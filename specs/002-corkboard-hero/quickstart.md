# Quickstart: validate the corkboard hero (s2)

Run everything from the worktree root: `/Users/islamkhattab/Documents/projects/the-naive-index-wt/s2` (branch `s2-hero`).

## Prerequisites
- `npm ci` has been run (Node 24).
- `mvp` includes `s1-scoring` (real `isWithinEventWindow`) and `s3-evidence` (`Stamp`). If not, rebase first: `git rebase mvp`.
- Hub requests HR-02 (tokens), HR-03 (copy) and HR-05 (skeleton label) are on `mvp`. HR-04 (links) is needed only for the three-sticker assertion.

## 1. Offline checks
```bash
npm run check            # lint + typecheck + unit tests, including tests/unit/hero/**
```
Expected:
- `tests/unit/hero/*` pass:
  - helpers (angle, ET format, chip, tape, verdict heading);
  - zone coverage;
  - SVG safety (tags, attrs, token colors, ≤ 15 KB per pose);
  - Satori/resvg render;
  - component render variants (no tape, index 0/19/20/…/100, five poses, long label, photo null, links null).
- The Dec 8 golden test (s1) still passes.

## 2. Pose evidence (SC-004)
```bash
EVIDENCE=1 npx vitest run tests/unit/hero/satori.test.ts
ls factory/evidence/s2/poses/   # pose-10.png pose-30.png pose-50.png pose-70.png pose-90.png gauge-45.png
```
Five visually distinct poses, each original (couch, phone).

## 3. e2e on the static export (desktop 1280, mobile 390)
```bash
PORT=3002 npm run e2e
```
Expected in `tests/e2e/hero.spec.ts`:
- chip "UPDATED 2:00 PM ET · NEXT DROP 4:00 PM", and "NEXT DROP SOON" with `page.clock` set past 21:00Z;
- gauge `role="img"` named "Patience-o-Meter: 45 of 100, 47 Tabs Open", number 45, "47 Tabs Open", playbook line;
- verdict "Q1 2027 VERDICT · DEC 8", the label, the four stamp counts and the reason;
- tape "Fed decision Dec 9 · CPI Dec 10, 8:30am · Do not trade the headline" with `role="note"`;
- intro copy exact (desktop) and `introShort` (mobile); zones card with the current zone marked by text and `aria-current`;
- outro copy exact, three stickers with `target="_blank"` and `rel="noopener noreferrer"`, and no monetization words;
- footer disclaimer, sources and FRED notice link;
- mobile: the bar is still at `top: 0` after scrolling to the outro;
- overflow at 320/390/768 is 0, and every visible link and button is ≥ 44×44;
- reduced motion: the needle has no running animation and sits at its final transform; without it, the needle is the only running animation;
- axe: no WCAG A/AA violations; layout-shift sum ≤ 0.1;
- desktop 1280×800: number, zone name, mascot and verdict label all lie above y = 800 (SC-001).

## 4. Screenshots
```bash
STREAM=s2 PORT=3002 npm run screenshot   # factory/evidence/s2/home-1280.png, home-390.png
```

## 5. Build
```bash
npm run build   # static export to out/
```

## 6. Lighthouse (evaluator only, collisions.md C14)
Serve `out/` with `node scripts/serve-out.mjs 3002`. Run Lighthouse through the chrome-devtools MCP with mobile emulation on `http://127.0.0.1:3002/`. Gates: Performance ≥ 90, Accessibility ≥ 95, CLS ≤ 0.1. Save the report under `factory/evidence/s2/`.
