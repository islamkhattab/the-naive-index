# Quickstart: validate the scoring engine

Prerequisites: `npm ci` in the worktree; HR-1 and HR-2 marked Done and the branch rebased on `mvp`.

| # | Run | Expect |
|---|---|---|
| 1 | `npm test -- tests/unit/scoring` | All scoring tests pass; no `todo` left in `golden.test.ts` |
| 2 | `npm run data -- --fixture --out "$(mktemp -d)"` then `diff <tmp>/latest.json data/latest.json` | Exit 0; no diff (US1-AS1, AS5, SC-001) |
| 3 | Run step 2 twice into two temp dirs, `cmp` the files | Identical (SC-005) |
| 4 | `time npm run data -- --fixture --out "$(mktemp -d)"` | Well under 1 s for the build itself (SC-004; the in-process timing test asserts < 1000 ms) |
| 5 | `npm run data` (no flag) | Exit 2, "live mode arrives with 004" |
| 6 | Sample tuning: change one `yield10` band edge in a copy of the config inside a test | Score changes; no `lib/` edit (SC-003, covered by `config.test.ts`) |
| 7 | `git status` after the tests | `data/` untouched |
| 8 | `npm run check && npm run e2e && npm run build` | All green |

Scenario → test file map: US1 → `score.test.ts`, `golden.test.ts`, `data-cli.test.ts`;
US2 → `status.test.ts`, `board.test.ts`; US3 → `verdict.test.ts`; US4 → `config.test.ts`,
`board.test.ts`; US5 → `calendar.test.ts`, `history.test.ts`. Details: [data-model.md](./data-model.md),
[contracts/](./contracts/).
