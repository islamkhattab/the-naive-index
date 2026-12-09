# Contract: `npm run data` (fixture mode)

```
npm run data -- --fixture [--fixture-dir <dir>] [--out <dir>]
```

| flag | default | meaning |
|---|---|---|
| `--fixture` | (required in 001) | read stored inputs, no network |
| `--fixture-dir` | `data/fixtures/dec8` | contains `readings.json`, `human.json`, `history.json`, `overrides.json` |
| `--out` | `data` | directory that receives `latest.json` |

Behaviour:
1. Parse and zod-validate every input (`BoardInput`, `HumanReadings`, `History`, `OverridesConfig`)
   and the config (`checkSignalsConfig`, `EventsConfig`, `HolidaysConfig`, `ScoringConfig`).
2. `buildBoard(...)`, then `Latest.parse` the result.
3. Write `<out>/latest.json` as `JSON.stringify(board, null, 2) + "\n"`. Nothing else is written
   (history appends are 004's job, using `toHistoryEntry`).
4. Exit 0 on success. Any validation error: message on stderr, nothing written, exit 1.
   No `--fixture`: "live mode arrives with 004", exit 2.

Exported for tests: `runFixture({ fixtureDir, outDir }): Promise<Latest>`. The module only runs
its CLI when executed directly.

Tests always pass `--out` / `outDir` under `os.tmpdir()`; they never write to `data/`.
