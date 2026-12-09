# Contract: Gauge and Mascot SVG art (s2 → s5)

The source is spec 002 Clarifications ("Gauge and Mascot reuse") and collisions.md C9. s5 imports these unchanged. Any other need goes through a hub request to s2.

## `components/Gauge.tsx` (server-safe, no hooks)
```ts
export type GaugeProps = {
  index: number;            // 0–100; clamped
  label: string;            // aria-label, e.g. "Patience-o-Meter: 45 of 100, 47 Tabs Open"
  width?: number;           // default 300 (viewBox 0 0 300 160)
  height?: number;          // default 160
  needleClassName?: string; // page only: enables the load sweep (Gauge.module.css)
};
```
- The output is one `<svg viewBox="0 0 300 160" role="img" aria-label={label}>` containing:
  - five zone arcs (stroke zone-1…zone-5, at the zone boundaries 20/40/60/80 of 0–100 → 0–180°);
  - a dotted ink guide arc;
  - the ink needle `<path>` inside `<g transform="rotate(θ 150 150)">`;
  - the pin hub `<circle>` (pin fill, ink stroke).
- There is no text inside the SVG. BEAR/BULL and the big number are HTML siblings.
- Without `needleClassName` the markup contains no `class`, `style` or `--var`.

## `components/Mascot.tsx`
```ts
export type MascotProps = { zone: ZoneId; size?: number /* default 200, viewBox 0 0 200 200 */ };
```
- It renders the pose for `zone` from `components/mascot/poses.ts` as `<svg viewBox="0 0 200 200" aria-hidden="true">`. The surrounding `<figure>` and `<figcaption>` ("me, today") belong to the page, not to the art.
- Poses:
  - `phone-face-down`: asleep, phone face-down, Zzz drawn as paths;
  - `doomscrolling`: wide eyes, coffee mug, glowing phone;
  - `tabs-open`: confused, ? marks as paths, stacked tabs;
  - `limit-order`: hard hat, focused, phone with a "BUY LMT" block drawn as paths;
  - `posting-rockets`: sunglasses, grin, rockets.
- All poses share a couch and a body base so they read as one character. The character is original (no borrowed characters or logos).

## Shared rules (unit-tested in `tests/unit/hero/svg-safety.test.ts`)
- Allowed tags: `svg, g, path, rect, circle, ellipse, line, polyline, polygon`.
- Forbidden: the `style`, `class`, `clip-path`, `mask`, `filter` and `mix-blend-mode` attributes; `var(`; the `<style>`, `<text>`, `<image>`, `<foreignObject>`, `<defs>` and `<use>` tags.
- Every color value comes from the `config/tokens.ts` values (HR-02). The test collects every fill and stroke value and checks it is in the token set, `none` or `transparent`.
- Each pose's serialized markup is ≤ 15 KB.
- `satori` → `resvg` renders the Gauge at 45 and all five poses to non-empty PNGs (`tests/unit/hero/satori.test.ts`).
