# Recorded FRED responses (hand-built)

These files copy the real FRED JSON shape (`observations[]` with string values, `"."` for a missing
day, `release_dates[]`). **The values are hand-built, not downloaded.** They carry no real data and no
API key. The tests use them with an injected `fetchImpl`, so no test touches the network.

Daily series list every weekday from 2026-10-01. 2026-11-26 (Thanksgiving) is `"."` in all of them,
and `DGS10` also has `"."` on 2026-11-20. Each series is linear in trading days, so every expected
value below is plain arithmetic. "20d" means 20 trading days earlier (holidays from
`config/holidays.json` skipped). The spark dates are -20, -15, -10, -5 and 0 trading days.

| File | Last date | Last value | Step per trading day | 20d earlier | Spark |
|---|---|---|---|---|---|
| DGS2 | 2026-12-08 | 4.60 | 0.01 | 4.40 | 4.40, 4.45, 4.50, 4.55, 4.60 |
| DFEDTARU | 2026-12-07 | 4.00 | 0 | 4.00 | constant |
| DGS10 | 2026-12-08 | 5.00 | 0.02 | 4.60 | 4.60, 4.70, 4.80, 4.90, 5.00 |
| T10YIE | 2026-12-08 | 2.30 | 0.01 | 2.10 | 2.10, 2.15, 2.20, 2.25, 2.30 |
| DFII10 | 2026-12-08 | 2.70 | 0.01 | 2.50 | 2.50, 2.55, 2.60, 2.65, 2.70 |
| DCOILBRENTEU | 2026-12-03 (lags) | 88.50 | 0.50 | 78.50 | 78.50, 81.00, 83.50, 86.00, 88.50 |

## Expected readings used by the tests

- **fedPath** = (DGS2 - DFEDTARU) / 0.25, one decimal. DFEDTARU is taken on or before the DGS2 date
  (12-07 for 12-08). Now (4.60 - 4.00) / 0.25 = **2.4**, 20d (4.40 - 4.00) / 0.25 = **1.6**, spark
  1.6, 1.8, 2.0, 2.2, 2.4. asOf 2026-12-08.
- **cpi** (`CPIAUCSL`, 24 months from 2024-11, first of the month). The June to October 2025 index is
  300.0, 300.5, 301.0, 301.5, 302.0. June to October 2026 is that times (1 + yoy), with yoy 4.0, 3.8,
  3.6, 3.4 and 3.2 percent: 312.000, 311.919, 311.836, 311.751, 311.664. So `yoy` **3.2**, `yoyPrev`
  3.4, `yoyPrev2` 3.6 (falling), and 20d inputs 3.4, 3.6, 3.8. Spark 4.0, 3.8, 3.6, 3.4, 3.2. asOf
  2026-10-01.
- **jobs** (`PAYEMS`, 12 months from 2025-11, thousands). Month-over-month changes from Dec 2025 to
  Oct 2026 are 150, 140, 130, 120, 110, 100, 90, 80, 70, 60, 50. The 3-month average is
  (50 + 60 + 70) / 3 = **60**, the previous one (60 + 70 + 80) / 3 = **70**, spark 100, 90, 80, 70, 60.
  asOf 2026-10-01.
- **Release dates** (`release-cpi.json`, `release-jobs.json`) include dates far outside the
  [now - 120 d, now + 400 d] window, which must be dropped. CPI on 2026-12-10 is 13:30Z (08:30 EST).

`malformed.json` is a FRED error body. `DGS10-out-of-range.json` ends with `503.0`, outside the 0 to 20
range for `DGS10`.
