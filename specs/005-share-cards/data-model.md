# Data Model: Share Cards and Share Sheet (spec 005)

All inputs are read-only. The only writes are the PNGs and `manifest.json` under `public/cards/` (build artifacts, never committed).

## Inputs

| Entity | Source | Fields used |
|---|---|---|
| **Board** (`Latest`) | `data/latest.json`, validated by `Latest.parse` (`lib/schema.ts`, hub) | `asOf`, `index`, `zone`, `verdict.counts`, `signals[]`, `lastFlip` |
| **BoardSignal** | `board.signals[]` | `id`, `kind`, `value`, `display`, `note`, `score`, `status`, `stale`, `asOf`, `spark`, `source` (`kind`, `name`, `readAt` for human) |
| **SignalConfig** | `config/signals.config.ts` | `id`, `label`, `post` (`name`, `initials`, `where`, `text`, `avatar`), `bullIf`, `weightBp` |
| **ZoneConfig** | `config/zones.ts` | `id`, `min`, `max`, `name`, `color` |
| **Site copy** | `config/site.ts` | `url`, `domainLabel`, `tagline`, `disclaimer`, `fredNoticeShort`, `shareText`, `parodyLabel`, `humanReadLabel`, `meterName`, `mascotCaption`, `evidence.statusWord` |
| **Card copy and tuning** | `config/cards.ts` (new, s5) | see below |
| **Tokens** | `config/tokens.ts` (`colors`) | every color on a card |
| **Fonts** | `assets/fonts/*.ttf` | Anton, Permanent Marker, Space Mono (400, 700), Inter (400, 600) |

## `config/cards.ts` (new)

```ts
export const cards = {
  specs: [
    { id: "og",       width: 1200, height: 630,  file: "og.png",       alt: "Patience-o-Meter {index}, {zone}, {bullish} bullish, {bearish} bearish" },
    { id: "age-well", width: 1200, height: 675,  file: "age-well.png", alt: "Did this post age well? {name}: {status}" },
    { id: "receipt",  width: 1080, height: 1080, file: "receipt.png",  alt: "Today's market, itemized: total vibe {index}, {zone}" },
  ],
  dir: "cards",                       // public/cards → /cards/*.png
  downloadName: "naive-index-{id}-{date}.png",
  maxBytes: 300_000,
  maxLen: { label: 28, postName: 22, postText: 110, note: 60, zone: 24, source: 32 },
  copy: { /* card titles, receipt lines, suffixes: research R9 */ },
  sheet: { title, intro, download, downloadLabel, copyLink, copied, copyFallbackLabel, postX, postLinkedIn, close },
  links: { xIntent: "https://x.com/intent/post?text={text}", linkedIn: "https://www.linkedin.com/sharing/share-offsite/?url={url}" },
} as const;
```

Validation: `tests/unit/cards/config.test.ts` checks unique ids and files, the three exact sizes, every template's placeholders, no `@` in any string, and that the links are https.

## Derived view models (pure, `cards/model.ts`, `lib/featured.ts`)

### FeaturedSignal
`pickFeaturedSignal(board, configs): BoardSignal | null` (research R7). Rules in order: `lastFlip` signal with non-null score → largest |score| among scored, non-null → higher `weightBp` → config order → `null`.

### CardSpec
`{ id: "og" | "age-well" | "receipt"; width; height; file; alt: string (filled); href: "/cards/<file>?v=<date>"; downloadName: string }`. Built by `cardSpecs(board)`.

### OgModel
`{ index, zoneName, zoneColor, markerPct (0–100), meterTitle ("PATIENCE-O-METER™ · DEC 8, 2026"), post: PostModel, stamp: Status, tagline, domain, disclaimer, fredNotice, pose: ZoneId, mascotCaption }`.

### PostModel
`{ name (clipped), initials, avatarColor (token), parodyLabel ("Overheard on X · parody"), text (clipped) }`. No handle field exists, so none can be rendered.

### AgeWellModel
`{ title, post: PostModel, receiptTitle, timestamp (ET, from board.asOf), label (clipped), reading: { kind: "value", display, spark: number[] | null, asOf, stale } | { kind: "human", note (clipped), readLine ("READ BY A HUMAN · Dec 7") }, needed ("UNDER 4.5%"), readsAs (status word), source ("SRC: FRED DGS10"), stamp: Status, domain, disclaimer, fredNotice }`.

### ReceiptModel
`{ title, tagline, receiptNo (from asOf hash), timestamp (ET), cashier, lines: ReceiptLine[] (≤ 12 rendered; more → last line "+N more"), counts: { bullish, improving, pending, bearish, neutral }, total: index, zoneName, barcode: number[] (bar widths from hash of asOf+index), noRefunds, domain, disclaimer, fredNotice }`.

### ReceiptLine
`{ label (clipped), status: Status, mark: "bull" | "improving" | "pending" | "bear" | "neutral", word ("BULL", "IMPROVING", "PENDING", "BEAR", "NEUTRAL"), suffix: "" | "(human-read)" | "not read yet" | "(stale)" }`.

### ShareModel (sheet)
`{ text (shareText), xHref, linkedInHref, copyUrl (shareUrl), cards: CardSpec[] }`. Built at build time in the server page props path: `ShareSheet` receives `board`, computes the model with pure helpers (no clock).

## State (share sheet)

```
closed ──(naive:share-open, showModal ok)──▶ open ──(Escape | Close)──▶ closed (focus → invoker)
          (showModal throws) → event not cancelled → s2 trigger copies the link
open: copyState ∈ { idle, copied, fallback }   reset to idle on close
opened-once flag: thumbnails mount on first open and stay mounted
```

## Outputs

| File | Size | Contents |
|---|---|---|
| `public/cards/og.png` | 1200×630, ≤ 300 KB | OG card |
| `public/cards/age-well.png` | 1200×675, ≤ 300 KB | Did this post age well? |
| `public/cards/receipt.png` | 1080×1080, ≤ 300 KB | Daily receipt |
| `public/cards/manifest.json` | — | `{ boardSha256, files: { og, "age-well", receipt } }` (sha256 hex) |
