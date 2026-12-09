# Hub requests: s2 (corkboard hero)

s2 doesn't edit hub-owned files. Each entry says what to change, why, and whether s2 is blocked without it. Ids are referenced from `plan.md`, `research.md` and `tasks.md`.

| Id | File(s) | Blocking? | Needed by |
|---|---|---|---|
| HR-01 | `app/page.tsx` | No (fallback exists) | T041 |
| HR-02 | new `config/tokens.ts` + `tests/unit/contract/tokens.test.ts` | **Yes**: Gauge and Mascot (US1) | T006, T007 |
| HR-03 | `config/site.ts` | **Yes**: all copy (SC-005) | T006 |
| HR-04 | `config/site.ts` `links` (operator) | **Yes** for US3 AS3 e2e only | T027 |
| HR-05 | `tests/e2e/skeleton.spec.ts` | **Yes**: e2e stays red until fixed | T047 |
| HR-06 | `docs/factory/collisions.md` §2 s2 row | No (bookkeeping) | before merge |
| HR-07 | `public/culprit.jpg` (operator asset) | No (placeholder) | — |

## HR-01: Header slot before `<main>`
- **Change**: In `app/page.tsx`, render `<Header board={board} />` as the first child of the fragment, before `<main>`, importing it from `@/components/Header`.
- **Why**:
  - A sticky element only sticks inside its parent. With the bar inside `<main>`, it unsticks when the footer is reached.
  - A `<header>` inside `<main>` is not the banner landmark (spec Clarifications: `<header>`, `<main>`, `<footer>`). `components/Header.tsx` returns a fragment: `MobileTopBar` (parent becomes `<body>`) plus `<header>` with the torn title, tagline, chip and Share button.
- **Fallback until done**: `HeroSection` renders the bar and header itself as fragment children of `<main>` (research R6). Removing them from `HeroSection` once HR-01 lands is a one-line s2 change.

## HR-02: `config/tokens.ts` (PRD §2 hex values for Satori-safe SVG)
- **Change**: Add `config/tokens.ts`:
  ```ts
  export const colors = {
    cork: "#b07a45", paper: "#fbf8f0", ink: "#111111", highlighter: "#ffe94a", pin: "#d7261e",
    manila: "#e8c98a", bull: "#1f3dff", improving: "#9fd3f0", pending: "#ffe94a", bear: "#ff5a1f",
    white: "#ffffff", "zone-1": "#2b2f8f", "zone-2": "#6c7bff", "zone-3": "#e2d9c3", "zone-4": "#ffb020", "zone-5": "#ff5a1f",
  } as const;
  ```
  Add a contract test that parses the `@theme` block of `app/globals.css` and asserts every `--color-<name>` equals `colors[name]`.
- **Why**: The Gauge and Mascot must use literal colors so Satori can render them (no CSS variables, C9). Principle 8 forbids ad-hoc hex in components, so the hex values need one reviewed, test-locked home. s5's card renderer needs the same module.

## HR-03: copy fields in `config/site.ts`
- **Change**: Add the fields listed in `data-model.md` §"Site config": `taglineHighlight`, `stepNotes`, `chip`, `gauge`, `mascotCaption`, `verdict`, `caution`, `eventTime`, `howItMoves`, `zonesCard`, `stickers`, `share`, `outro.photo` (null).
- **Proposed copy** (PRD-derived; the operator may edit the wording):
  - `stepNotes`:
    - "What the internet says."
    - "What the data says right now, and the line between bull and bear."
    - "Bullish, improving, pending or bearish for stocks."
    - "All stamps, weighted, on one 0–100 dial."
  - `howItMoves.lines`:
    - "Each signal scores −2 (bear) to +2 (bull)."
    - "Weighted, summed, mapped to 0–100."
    - "3–4 bullish = bull confirmed."
    - "Big event within 48h = Pending."
    - "Data refreshes every 2h."
  - The design's "No humans harmed" is dropped because human-read signals exist now.
  - `eventTime`: `{ fomc: "date", cpi: "datetime", jobs: "datetime" }`. This produces "Fed decision Dec 9 · CPI Dec 10, 8:30am" (US2 AS1).
- **Why**: SC-005 and principle 3: no copy in components.

## HR-04: sticker link URLs (operator gate)
- **Change**: Set `site.links.linkedin`, `site.links.x` and `site.links.github` to real https URLs.
- **Why**: US3 AS3 asserts three sticker links. While a link is null, s2 omits that sticker rather than render a dead link, and the e2e assertion for three links fails. This is intentional: it is a launch gate.

## HR-05: align the I0 skeleton test with spec 002
- **Change**: In `tests/e2e/skeleton.spec.ts`, change the gauge name from `"Patience-o-Meter™: 45 of 100, 47 Tabs Open"` to `"Patience-o-Meter: 45 of 100, 47 Tabs Open"`.
- **Why**: Spec 002 US1 AS2 fixes the aria-label without "™". Screen readers would read "trademark" mid-number. s2 implements the spec wording, so the I0 assertion would fail.

## HR-06: ownership rows
- **Change**: Add to the s2 row in collisions.md §2:
  - `components/Gauge.module.css`, `components/mascot/**`, `components/RefreshChip.tsx`, `components/CulpritPlaceholder.tsx`;
  - `lib/hero.ts` (pure display helpers, clock injected);
  - `tests/unit/hero/**`;
  - `factory/evidence/s2/**` (evidence output).
- **Why**: These files are new and nobody owns them yet. `lib/hero.ts` follows the `lib/` purity rules (principle 4) and is covered by tests written first.

## HR-07: the culprit photo (operator asset)
- **Change**: Optionally add `public/culprit.jpg` (square, ≥ 400px, < 60 KB) and set `site.outro.photo = "/culprit.jpg"`.
- **Why**: The PRD §3 photo slot. Until then, the cartoon placeholder renders with `alt=""` (spec edge case).

---

## Hub decisions (2026-12-09)

- **HR-01, HR-02, HR-03, HR-05, HR-06: applied** on `mvp` as `aba27ae`, with the copy as proposed. `components/Header.tsx` exists as an I0 placeholder slot rendered before `<main>`.
- **HR-04 (sticker URLs) and HR-07 (photo): open operator gates.**
- Note: `BoardSignal.asOf` is now nullable (s1 HR-2).

## Status (s2 build, 2026-12-09)

- HR-01, HR-02, HR-03, HR-05, HR-06: landed on mvp and synced. s1 and s3 are merged; `Stamp` and `isWithinEventWindow` are used as-is.
- HR-04 (sticker URLs) open: `site.links.*` are null, so no stickers render. `hero.spec.ts` "outro" asserts the stickers are absent until the URLs exist; flip it to the href assertions when they land.
- HR-07 (photo) open: the cartoon placeholder renders.
- No new hub requests. `Footer.tsx` already met T034 as shipped by I0 and is unchanged.
