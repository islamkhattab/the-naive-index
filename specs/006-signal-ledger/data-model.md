# Data model: spec 006

Nothing is stored. Every entity is derived at render time from `config/signals.config.ts`, `config/site.ts`, `config/scoring.ts` and the validated board (`Latest`, `lib/schema.ts`).

## OrderMode
- `"weight" | "trend"`. React state in `Evidence`, initial `"weight"` on every load. Never persisted (no storage, no cookies, no URL param).

## CardModel (spec 003, unchanged shape)
- Built by a shared `toCard()` in `components/evidence-model.ts`. `globalIndex` is the position in the **active** order and drives the mobile "first 4".

## Evidence view (new)
```ts
type EvidenceView =
  | { mode: "weight"; cards: CardModel[] }              // one run, weight order
  | { mode: "trend"; groups: StatusGroup[] };           // spec 003 groupSignals output
```
- `orderByWeight(signals, configs, ctx): CardModel[]`: sorted with `compareByWeight`.
- `compareByWeight(configs)`: `(a, b) => b.weightBp - a.weightBp || orderOf(a.id) - orderOf(b.id)`.
- `groupSignals(...)`: unchanged signature and output (the spec 003 unit tests keep passing).

## ChecklistRow (new, `components/checklist-model.ts`)
| Field | Type | Source | Rule |
|---|---|---|---|
| `id` | `SignalId` | config | one row per config whose `scoring.kind !== "event"` (10 rows today) |
| `label` | string | `config.label` | |
| `summary` | string | `config.summary` | required, 1–80 chars, else throw |
| `weightLabel` | string | `config.weightBp` | `fill(site.ledger.weight, { pct: weightBp / 100 })`; `site.ledger.contextOnly` when the board `kind` is `context` |
| `valueLabel` | string | board `display` | `site.evidence.notReadYet` when `asOf === null` |
| `asOfLabel` | string \| null | board `asOf` | `fill(site.evidence.asOf, { date: formatDate(asOf) })`; null when never read |
| `sourceUrl` | string \| null | board `source.url` | the visible source link in the value cell points here (principle 2); null for a never-read human signal |
| `sourceName` | string | board `source.name` | visible link text via `site.evidence.sourceRow` (FRED attribution) |
| `status` | `Status` | board `status` | rendered with `Stamp` (word always visible) |
| `unread` | boolean | `asOf === null` | |
| `stale` | boolean | board `stale` | false when `unread` (never read wins, as on the card) |

Order: `compareByWeight` on the config entries.

## ChecklistModel (new)
```ts
type ChecklistModel = {
  rows: ChecklistRow[];
  totalLabel: string;          // fill(site.ledger.total, { pct: scoredSumBp / 100 }) -> "100%"
  showNeverReadNote: boolean;  // any scored row unread
  mathLines: string[];         // site.ledger.mathLines with {days} = scoring.staleTradingDays
};
```
Validation (each throws, so `next build` fails):
- the scored `weightBp` sum must be exactly 10000;
- every non-event config id must be on the board;
- every row needs a `summary` of 1–80 characters;
- `mathLines` must have exactly 4 entries.

## Config additions (hub requests)
- `SignalConfig.summary?: string` (HR-1).
- `site.ledger` copy block (HR-2). See `hub-requests.md` for keys and text.
