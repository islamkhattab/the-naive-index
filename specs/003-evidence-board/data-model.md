# Data Model: Evidence Board (s3)

s3 reads data; it never writes `latest.json` or config. Source types are the hub contract in `lib/schema.ts` (`BoardSignal`, `Latest`, `SignalConfig`, `Status`). This file names the inputs s3 relies on and the derived view model built by `components/evidence-model.ts`.

## Inputs (read-only)

### Board (`Latest`, from `app/board.ts`, Dec 8 fixture on `mvp`)
| Field | Used for |
|---|---|
| `asOf` | "now" for event countdowns (research R7) |
| `verdict.counts` | legend counts (bullish, improving, pending, bearish) |
| `signals[]` | one card each |

### Scored signal (`BoardSignal`)
| Field | Used for | Notes |
|---|---|---|
| `id` | config lookup, React key, DOM ids (`card-<id>`, `back-<id>`, `label-<id>`), tilt seed | |
| `kind` | `scored` / `context` / `event` → weight slot and receipt variant | |
| `display` | big value; for human-read, the owner's note; for events, the date | |
| `note` | line under the value | |
| `status` | stamp and group | |
| `stale` | stale treatment | computed upstream (001/004), including expired human readings |
| `asOf` | "as of <date>" and "STALE · last updated <date>" | date-only, formatted in UTC |
| `spark` | sparkline (≥ 2 points) | null for human-read and events. **Assumption:** same unit as the scoring input (see R8) |
| `source` | source row: `fred` → "<name> ↗" link; `calendar` → link if `url`; `human` → "chart ↗" link + `readAt` + `expiresAt` | |
| `nextEventAt` | countdown (events only) | |
| `override` | ignored (override badge is v1.1, out of scope) | |

### Signal definition (`SignalConfig`, `config/signals.config.ts`)
`label`, `post` (`name`, `initials`, `where`, `text`, `avatar`), `bullIf`, `bearIf`, `why`, `watchFor`, `weightBp`, `source.name`, `scoring` (threshold derivation only).

### Evidence copy (`site.evidence`, hub request HR-1) plus existing `site.parodyLabel`, `site.humanReadLabel`.

## Derived view model (pure, `components/evidence-model.ts`)

```ts
type CardModel = {
  signal: BoardSignal;
  config: SignalConfig;
  variant: "data" | "human" | "event";   // from source.kind / kind
  globalIndex: number;                    // position after grouping; drives mobile collapse
  tiltDeg: number;                        // tiltFor(id, tiltMaxDeg), in [-2.5, 2.5], 0.5 steps
  weightLabel: string;                    // "WEIGHT 15%" | "CONTEXT ONLY" | "EVENT"
  asOfLabel: string;                      // "Dec 7"
  countdown: string | null;               // events only, from board.asOf
  readAtLabel: string | null;             // human-read only
  expiresLabel: string | null;            // human-read only
  threshold: number | null;               // bullThreshold(config.scoring, last spark)
};

type StatusGroup = { status: Status; heading: string; cards: CardModel[] }; // non-empty groups only; heading = groupHeading filled with statusName + card count
```

### Functions (all pure, all unit-tested first)
| Function | Contract |
|---|---|
| `configFor(id, configs)` | returns the config; throws `Error` naming the id when missing (build fails) |
| `groupSignals(signals, configs)` | groups in `STATUS_ORDER` (`bullish, improving, pending, bearish, neutral`), config order inside a group, assigns `globalIndex`, drops empty groups |
| `tiltFor(id, maxDeg)` | FNV-1a based, deterministic, within ±maxDeg, 0.5° steps |
| `weightLabel(signal, config, copy)` | scored → `WEIGHT {weightBp/100}%`; context → `CONTEXT ONLY`; event → `EVENT` |
| `formatDate(isoDate)` / `formatDateTimeET(iso)` | "Dec 7"; UTC for date-only, `America/New_York` for datetimes |
| `formatCountdown(fromIso, toIso, copy)` | "in 1 day, 0 h", "in 5 h", "in 12 min", "now" |
| `bullThreshold(scoring, latest)` | number or null per R8 |
| `fill(template, vars)` | `{name}` interpolation for config copy |
| `allStale(signals)` | true when every signal is stale (and there is at least one) |

## State (client)
| Owner | State | Transitions |
|---|---|---|
| `SignalCard` | `flipped: boolean` (default false) | button activation toggles; no other card is affected |
| `Evidence` | `expanded: boolean` (default false), `statusText: string` | "Show all" → `expanded=true`, focus first newly shown card, status "Showing all <n> signals"; "Show fewer" → `expanded=false`, focus stays, status cleared |

## Validation rules (from the spec)
- Every board signal has a config entry (FR edge case) → build error otherwise.
- Posts never contain `@`; initials are 2 characters; `where` ∈ {X, Facebook} (SC-003, already enforced by the schema type plus the s3 guard test).
- Human-read cards render no sparkline and no numeric value field (FR-010).
- Stale and Neutral treatments use no opacity (Clarification). The only opacity utility is on the inactive flip face, paired with `invisible`.
