# Quickstart: validating the data pipeline (004)

## Offline (builder and evaluator, no secrets)
```bash
npm ci
npm test -- tests/unit/pipeline     # every US scenario tagged (check: unit)
npm run check                        # lint, typecheck, all unit tests incl. the Dec 8 golden test
npm run e2e && npm run build         # the fixture site is unaffected
docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.7   # or the 1.7.7 release binary
```

These scenarios map to the tests in tests/unit/pipeline:

| Scenario | Test file |
|---|---|
| US1-AS1 full run | `live-run.test.ts` |
| US1-AS2 schedule/DST | `schedule.test.ts` |
| US1-AS4 idempotent | `live-run.test.ts` |
| US1-AS1 compute and run record | `compute.test.ts`, `run-record.test.ts` |
| US2-AS1/2/3 failures | `failures.test.ts`, `observations.test.ts` |
| US3-AS1 CPI | `cpi.test.ts` |
| US3-AS2 Fed path | `fed-path.test.ts` |
| US3-AS3/4 human input | `human-input.test.ts` |
| US3-AS5 jobs | `jobs.test.ts` |
| US4-AS1/2 releases | `releases.test.ts` |
| FR-009 redaction | `fetch.test.ts` |
| freshness guard | `freshness.test.ts` |
| config rules | `pipeline-config.test.ts` |
| workflow guards | `workflow.test.ts` |
| purity and secrecy | `purity.test.ts` |

## Local live dry run (operator only, with a FRED key)
The operator exports `FRED_API_KEY` in their own shell. It is never written to a file, and agents
never read `.env`.
```bash
mkdir -p "$TMPDIR/tni-data"
npm run data -- --live --manual --data-dir "$TMPDIR/tni-data"; echo "exit $?"         # expect 0
npm run data -- --live --manual --data-dir "$TMPDIR/tni-data" --fail-source DGS10; echo "exit $?"   # expect 3
```

Expected results:
- `yield10` keeps its first-run `asOf`, and every other signal updates.
- The run record lists `DGS10` as failed.
- `latest.json` values match fred.stlouisfed.org for each series (SC-005).

## On GitHub (operator gates: OP-1 to OP-4 in hub-requests.md)
1. From `mvp`, run `gh workflow run refresh.yml --ref mvp -f signal=none`. This is a preview deploy
   with no data commit. Check that the job takes less than 2 min (US1-AS3), the run summary, and
   the preview URL.
2. Run the same with `-f signal=spy -f score=1 -f trend=flat -f note="Higher low held" -f link=https://…`.
   The preview shows SPY as read by a human.
3. Run it with `-f signal=hySpread -f note="Spread 3.1%"`. The job fails with the reason, and nothing
   is deployed.
4. After the operator merges to `main`, the first scheduled run creates the `data` branch, and later
   runs inside the same slot skip with exit 10.
