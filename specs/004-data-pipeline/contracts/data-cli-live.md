# Contract: `npm run data`, live mode and freshness check

Fixture mode (`--fixture`, from specs/001-scoring-engine/contracts/data-cli.md) is unchanged and its
tests keep passing.

```
npm run data -- --live --data-dir <dir> [--now <iso>] [--manual] [--fail-source <seriesId>]
npm run data -- --check-fresh --data-dir <dir> [--now <iso>]
```

| flag | meaning |
|---|---|
| `--live` | Fetch FRED, score and write into `<dir>` |
| `--data-dir` | Required. The data files (`$RUNNER_TEMP/data` in CI, extracted from the `data` branch). A missing file is bootstrapped from `data/human.json`, `[]` or `{}` |
| `--now` | Clock override for tests and drills, `YYYY-MM-DDTHH:MM:SSZ`. Default: the wall clock truncated to the minute. Must not be in the future (exit 1) |
| `--manual` | Dispatch run: bypasses the gate, uses `now` as `asOf`, and reads the `HUMAN_*` env |
| `--fail-source` | Drill only (SC-002): treats that series (or `release:cpi` / `release:jobs`) as failed without fetching it. May be repeated |
| `--check-fresh` | Exits 1 when `<dir>/latest.json` is older than `pipeline.freshness.maxTradingDays`, or is missing. Used only by `refresh.yml` on `main` deploys; `npm run build` never runs it |

## Environment
- `FRED_API_KEY` is required for `--live`. If it is missing: message `FRED_API_KEY is not set`,
  exit 1, nothing written.
- `HUMAN_SIGNAL`, `HUMAN_SCORE`, `HUMAN_TREND`, `HUMAN_NOTE`, `HUMAN_LINK` are read only with `--manual`.
- `GITHUB_STEP_SUMMARY` is optional. When it is set, the run record is appended there.

## Exit codes
| code | meaning | files written |
|---|---|---|
| 0 | OK, every source succeeded | yes |
| 3 | Partial: at least one source failed (fallback used, including release dates) | yes |
| 10 | Skipped: no unserved slot (scheduled runs only) | no |
| 1 | Fatal: missing secret, invalid human input, expired calendar, invalid board, any thrown error | no |
| 2 | Usage error | no |

## Behaviour (live)
1. Validate the config (`checkSignalsConfig`, the zod config schemas, and the `config/pipeline.ts`
   schema) and `FRED_API_KEY`.
2. Read `<dir>`: `latest.json` (only for `lastSlot` = its `asOf`), `history.json`, `human.json`,
   `readings.json`, `releases.json`.
3. Scheduled: `shouldRun(now, lastSlot)`. With no slot, exit 10. With a slot, `now := slot`.
4. Manual: parse the human input. If it is invalid, exit 1.
5. Fetch the 8 series and 2 release lists in parallel, with timeout, retry and redaction.
6. Compute the readings. A failed or invalid signal takes its cached reading, or `null`.
7. `buildBoard(input, history, { ...cfg, overrides: config/overrides.json, mode: "live" })`, then
   `Latest.parse`.
8. Write the 5 files (temp file, then rename), print the run record, and exit 0 or 3.

Exported for tests:
- `runLive({ dataDir, now, manual, failSources, env, fetchImpl, sleep?, clock?, config? }): Promise<RunRecord>`.
  It never calls `process.exit` and never throws: a fatal problem returns `outcome: "fatal"` with a
  redacted `error`, and nothing is written. `sleep`, `clock` and `config` (holidays, events, pipeline,
  overrides) are test seams.
- `checkFresh({ dataDir, now }): { ok, ageTradingDays }`.
