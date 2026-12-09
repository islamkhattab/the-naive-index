# Contract: `npm run cards` (s5 → s4 pipeline, build)

`package.json` already defines `"cards": "tsx scripts/render-cards.tsx"`. s5 implements the script. s4 (spec 004 FR-006) and the `prebuild` hook (hub request HR-1) call it.

## Invocation
```
npm run cards [-- --in <latest.json path>] [-- --out <dir>]
```
- `--in`: default `data/latest.json`.
- `--out`: default `public/cards`.

## Behavior
1. Read `--in`, parse with `Latest.parse` (`lib/schema.ts`). Invalid → exit 1, write nothing.
2. Read fonts from `assets/fonts/` only. No network access of any kind (FR-009). A missing glyph → exit 1 (`loadAdditionalAsset` throws).
3. `pickFeaturedSignal` returns `null` → exit 1 with `No featured signal: every scored signal is unread`, write nothing (the previous deploy keeps serving).
4. If `<out>/manifest.json` has the same `boardSha256` and all three files exist with the recorded hashes → print `cards up to date` and exit 0.
5. Otherwise render `og.png` (1200×630), `age-well.png` (1200×675), `receipt.png` (1080×1080), write them, then write `manifest.json`. Each file is written to a temp name and renamed, so a crash never leaves a half-written PNG.
6. Any PNG > 300 KB → exit 1 (the budget is a test and a runtime guard).
7. Print one line per card: `<file> <width>x<height> <bytes>B <sha256-12>` and the total time. Exit 0.

## Guarantees
- Deterministic: the same `--in` file produces byte-identical PNGs (no timestamps, no PNG text chunks, no clock).
- Total time < 20 s for the three cards (FR-010; expected a few seconds).
- Reads only `--in`, `assets/fonts/**` and imported config. Writes only `--out`.

## Pure API (for tests and s4)
```ts
// cards/render.ts
export type RenderedCard = { id: "og" | "age-well" | "receipt"; file: string; width: number; height: number; png: Buffer };
export function loadFonts(dir?: string): SatoriFont[];               // reads assets/fonts once
export async function renderCards(board: Latest, fonts: SatoriFont[]): Promise<RenderedCard[]>;
```
