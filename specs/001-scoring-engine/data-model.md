# Data Model: Scoring Engine (001)

Schemas marked **(HR-1)** / **(HR-2)** are added to the hub-owned `lib/schema.ts` through
[hub-requests.md](./hub-requests.md). Everything else already exists there.

## Inputs

### `Reading` (HR-1): one FRED-derived or context signal

| field | type | notes |
|---|---|---|
| `value` | number | the displayed value and the Improving input (fedPath: hikes; cpi: yoy; jobs: 3-mo avg k) |
| `value20d` | number \| null | value 20 US trading days earlier (monthly: latest print available then) |
| `inputs` | Record<string, number>? | required for `rules` signals (cpi: `yoy`, `yoyPrev`, `yoyPrev2`); bands use `{ [input]: value }` |
| `inputs20d` | Record<string, number> \| null? | same, 20 trading days earlier; used for `score20d` of rules signals |
| `display`, `note` | string | computed by 004 (e.g. `"+1, then 2"`, `"Was 3 more hikes"`) |
| `asOf` | ISO date | observation date |
| `spark` | number[] (≤ 20) | recent observations, newest last; the board keeps the last 5 (R2) |

### `BoardInput` (HR-1)

| field | type | notes |
|---|---|---|
| `now` | ISO datetime | the schedule slot; becomes `Latest.asOf` (the injected clock) |
| `nextRefresh` | ISO datetime | from the scheduler (R6) |
| `readings` | partial record SignalId → Reading \| null | FRED and context signals; absent/null = missing (R12) |
| `human` | `HumanReadings` (exists) | spy, aiTrade, hySpread |
| `releases` | `{ cpi: datetime[], jobs: datetime[] }` | past and future release times (FRED release dates + config 08:30 ET) |

### Engine config (passed in, never imported by `lib/`)

- `signals` (`config/signals.config.ts`, unchanged): weightBp, `affectedBy`, `scoring`
  (bands / rules / human / context / event), `improvingMinMove`, `source`, `HUMAN_READING_TTL_DAYS`.
- `zones` (`config/zones.ts`, hub): ranges and ids.
- `holidays` (`config/holidays.json`): `closed[]`, `earlyClose[]`, `expires`. Schema `HolidaysConfig` (HR-1).
- `events` (`config/events.2026-2027.json`): `fomc[]` datetimes, `releaseTimeET`. Schema `EventsConfig` (HR-1).
- `overrides` (`config/overrides.json`, unchanged file): Schema `OverridesConfig` (HR-1):
  `signals: Partial<Record<SignalId, { score, setAt, expiresAt, note? }>>`,
  `verdict: { label, reason, setAt, expiresAt, note? } | null`.
- `scoring` (**new** `config/scoring.ts`, schema `ScoringConfig` (HR-1)):

| key | Dec 8 value |
|---|---|
| `eventWindowHours` | 48 |
| `staleTradingDays` | 2 |
| `lookbackTradingDays` | 20 |
| `sparkLength` | 5 |
| `monthly` | `{ cpi: "cpi", jobs: "jobs" }` (signal → release series) |
| `events` | `fomc: { name: "Fed decision", tier: 1, showTime: false, note: "Watch the 2027 outlook" }`, `cpi: { name: "CPI", tier: 1, showTime: true, note: "{month} CPI" }`, `jobs: { name: "Jobs report", tier: 1, showTime: true, note: "{month} jobs" }` |
| `verdict.thresholds` | `euphoriaIndex 80, confirmBullish 4, leanBullish 3, moderateMargin 1, bearBearish 5, bearIndex 20` |
| `verdict.labels` | Euphoria: take profits · Bull confirmed · Leaning bull, almost confirmed · Leaning bull-moderate, not confirmed · Bear in charge: ladder armed · Mixed: hold, small buys |
| `verdict.reason` | `"Confirms at {lean}–{confirm} bullish; {dates} can flip {n}."` / `"Confirms at {lean}–{confirm} bullish; no big event in the next 48h."` |
| `numberWords` | zero … twelve |
| `human` | `sourceName: "Read by a human"`, trend notes `toward: "Trend: toward bullish"`, `flat: "Trend: flat"`, `away: "Trend: away from bullish"`, `missing: "Waiting for a human reading"` |
| `missing` | `display: "No data yet"`, `note: "Source failed; showing nothing rather than guessing"` |
| `noNextEvent` | `"Date TBA"` |

## Output: `Latest` (exists, PRD §7)

Per signal kind:

| field | scored FRED / context | human-read | event tile |
|---|---|---|---|
| `kind` | `scored` / `context` | `scored` | `event` |
| `value` | reading.value | null | null |
| `display` / `note` | reading | human note / trend note from config | date copy / config note |
| `score` | band or rule (context: 0); override wins | as entered; override wins | null |
| `status` | first-match (R4) | first-match, Improving from trend | Pending in window, else Neutral |
| `stale` | daily or monthly rule (R8) | `now ≥ readAt + 7d` | false |
| `asOf` | reading.asOf | NY date of `readAt` | board NY date |
| `spark` | last 5 of reading.spark | null | null |
| `source` | `{ kind: "fred", name, url }` from config | `{ kind: "human", name, url: link, readAt, expiresAt }` | `{ kind: "calendar", name, url }` |
| `override` | active signal override or null | same | null |
| `nextEventAt` | null | null | next occurrence |

Board fields: `asOf = now`, `nextRefresh`, `index` (R1), `delta1d` / `trend20d` (R9), `zone`
(`zones` range containing `index`), `verdict { quarter, label, counts, reason, override }` (R10),
`events` (R7), `signals` (config order), `lastFlip` (R9).

**Counts**: statuses of scored + context signals (10). Event tiles never counted. `neutral`
reported separately.

## Status (first match wins, PRD §6)

```
Pending   ← some event e with e.id ∈ affectedBy, tier 1, 0 ≤ e.at − now ≤ 48h
Bullish   ← score ≥ +1
Bearish   ← score ≤ −1
Improving ← score = 0 and (score > score20d or moved toward bull region by ≥ minMove)   [human: trend = toward]
Neutral   ← otherwise (and every null score outside the window)
```

## Dec 8 fixture (`data/fixtures/dec8/`)

`readings.json`: `now 2026-12-08T19:00:00Z`, `nextRefresh 2026-12-08T21:00:00Z`.

| signal | value | value20d | asOf | spark | score → status |
|---|---|---|---|---|---|
| fedPath | 1.5 (hikes) | 2.6 | 2026-12-07 | 2.6, 2.3, 2, 1.8, 1.5 | 0 → Pending (FOMC in 24h) |
| cpi | 4.1 (yoy 4.1/4.0/3.9) | 4.0 | 2026-10-01 | 3.7 … 4.1 | −1 → Pending (CPI in 42.5h) |
| yield10 | 5.03 | 4.8 | 2026-12-07 | 4.8 … 5.03 | −1 → Bearish |
| breakeven10 | 2.05 | 2.24 | 2026-12-07 | 2.24 … 2.05 | +1 → Bullish |
| realYield | 2.9 | 2.7 | 2026-12-07 | 2.7 … 2.9 | −1 → Bearish |
| brent | 91 | 96 | 2026-12-04 | 96 … 91 | 0 → Improving (distance 1 vs 6) |
| jobs | −6 | −31 | 2026-11-01 | −40 … −6 | 0 → Improving (106 vs 131k) |

`display`/`note` per reading copy the I0 fixture strings exactly. `releases`: cpi
`2026-11-10T13:30:00Z`, `2026-12-10T13:30:00Z`; jobs `2026-11-06T13:30:00Z`,
`2026-12-04T13:30:00Z`, `2027-01-08T13:30:00Z` (fixture inputs; none fresh-breaking).

`human.json`: spy +1 flat, aiTrade −1 away, hySpread 0 toward; notes and links equal the I0
fixture's `display` and `source.url`; `readAt 2026-12-07T22:00:00Z`.

`history.json`: two entries.
1. `2026-11-09T19:00:00Z`, index 39, zone `doomscrolling`: statuses as Dec 8 except `yield10`
   `improving` (gives `trend20d` 6).
2. `2026-12-05T15:00:00Z`, index 45, zone `tabs-open`: statuses identical to Dec 8 (gives
   `lastFlip` yield10 improving → bearish at 2026-12-05). No Dec 7 board → `delta1d` null.

`overrides.json`: `{ "signals": {}, "verdict": null }`.

Expected: index 45 (`sumBp` −2000), `tabs-open`, "Leaning bull-moderate, not confirmed",
counts 2/3/2/3/0, reason "Confirms at 3–4 bullish; Dec 9 and 10 can flip two.", quarter `2027Q1`,
output equal to `data/latest.json`.
