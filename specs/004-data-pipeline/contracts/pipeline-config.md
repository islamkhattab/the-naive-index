# Contract: `config/pipeline.ts` (s4-owned, principle 3)

It exports `pipeline` with `satisfies PipelineConfig`. The zod schema `PipelineConfig` is local to
`scripts/readings/pipeline-config.ts` (it isn't a hub contract), and a unit test parses the exported value.

```ts
{
  fred: {
    baseUrl: "https://api.stlouisfed.org/fred",
    timeoutMs: 10_000, retries: 2, backoffMs: [1_000, 3_000],
    series: {          // seriesId → lookback (days) and plausible range
      DGS2:         { lookbackDays: 60,  range: [0, 20] },
      DFEDTARU:     { lookbackDays: 60,  range: [0, 20] },
      DGS10:        { lookbackDays: 60,  range: [0, 20] },
      T10YIE:       { lookbackDays: 60,  range: [-2, 10] },
      DFII10:       { lookbackDays: 60,  range: [-5, 10] },
      DCOILBRENTEU: { lookbackDays: 60,  range: [5, 400] },
      CPIAUCSL:     { lookbackDays: 760, range: [100, 1000] },
      PAYEMS:       { lookbackDays: 400, range: [100_000, 250_000] },
    },
    releases: { cpi: 10, jobs: 50, limit: 24, keepPastDays: 120, keepFutureDays: 400 },
  },
  schedule: { slotsET: ["09:30", "11:30", "13:30", "15:30", "16:30"], windowMinutes: 45 },
  readings: {               // display and note copy, operator-tunable
    fedPath:     { decimals: 1, labels: [ /* { max, maxInclusive?, label } ascending; last has no max */ ], note: "20 days ago: {display20d}" },
    cpi:         { decimals: 1, display: "{value}%", note: "Next print {nextRelease}" },
    yield10:     { decimals: 2, display: "{value}%", note: "20 days ago: {display20d}" },
    breakeven10: { decimals: 2, display: "{value}%", note: "20 days ago: {display20d}" },
    realYield:   { decimals: 2, display: "{value}%", note: "20 days ago: {display20d}" },
    brent:       { decimals: 2, display: "${value}", note: "20 days ago: {display20d}" },
    jobs:        { decimals: 0, display: "{signed}k/mo", note: "Next report {nextRelease}" },
  },
  freshness: { maxTradingDays: 2 },
}
```

Rules enforced by the unit test:
- Every FRED signal in `config/signals.config.ts` has a `readings` entry.
- Every series is one of the 8 permitted ids; no other host or series appears.
- `range[0] < range[1]`.
- `slotsET` is sorted `HH:MM`.
- The `fedPath.labels` maxima ascend, and each edge is a fedPath band edge with the same inclusivity (labels default to inclusive).
- Note templates use only the tokens `{display20d}`, `{nextRelease}`, `{value}`, `{signed}`.

The copy is a proposed default. The operator can change any string here with no code change.
