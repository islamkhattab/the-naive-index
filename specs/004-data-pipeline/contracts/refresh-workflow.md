# Contract: `.github/workflows/refresh.yml` (escalate path: operator review)

## Triggers
- `schedule`: `cron: "7,37 13-22 * * 1-5"` (UTC).
- `workflow_dispatch` inputs:
  - `signal`: choice of `none | spy | aiTrade | hySpread`, default `none`;
  - `score`: choice of `-2 | -1 | 0 | 1 | 2`, default `0`;
  - `trend`: choice of `toward | flat | away`, default `flat`;
  - `note`: string;
  - `link`: string.
- `push`: branches `[main]`. Builds and deploys only; no fetch and no data commit.

## Job settings
- `permissions: { contents: write }`, the only one needed, to push the `data` branch.
- `concurrency: { group: refresh-<ref>-<data|deploy>, cancel-in-progress: false }`: schedule and dispatch
  share the `data` group (one data push at a time); push runs use `deploy`, so a cron run never cancels a
  pending push run.
- `defaults.run.shell: bash`; every multi-line `run:` starts with `set -euo pipefail`.
- `timeout-minutes: 5`, `runs-on: ubuntu-latest`.
- Actions pinned to full commit SHAs, each with a version comment: `actions/checkout` v5,
  `actions/setup-node` v5, `actions/cache` v4. The builder resolves each SHA with
  `gh api repos/<owner>/<repo>/commits/<tag> --jq .sha`.

## Steps (in order)
1. Checkout `main` (`persist-credentials: false`).
2. **Secrets present**: fail if `CLOUDFLARE_API_TOKEN` or `CLOUDFLARE_ACCOUNT_ID` is empty, and if
   `FRED_API_KEY` is empty on non-push events. Values are referenced only as `env:` and tested with
   `[ -n "$X" ]`, never echoed.
3. **Prepare the data branch** outside the workspace (research R8): `DATA_DIR=$RUNNER_TEMP/data`.
   `git ls-remote --exit-code` exit 2 means no branch yet; any other non-zero exit fails the job. When
   the branch exists it is fetched to `refs/remotes/origin/data`, `git ls-tree` must list only
   `latest|history|human|readings|releases.json` as mode `100644` blobs, and each is extracted with
   `git show <ref>:<file>` into `DATA_DIR`. The job token is passed to git as an `http.extraheader`, never in a URL.
4. `setup-node` (`.nvmrc`, `cache: npm`), cache `.next/cache`, `npm ci`.
5. **Data** (schedule and dispatch only), `id: data`:
   - `env`: `FRED_API_KEY`, `HUMAN_*: ${{ inputs.* }}`, and `MANUAL` (`--manual` on a dispatch);
   - runs `npm run data -- --live --data-dir "$DATA_DIR" $MANUAL`;
   - a wrapper maps exit 10 to `skip=true`, exit 3 to `partial=true`, and any other non-zero exit to
     a failed step. A skipped run's reason is in the run record and the step summary.
6. **Copy** `DATA_DIR/{latest,history,human}.json` into `data/` (also on a skip). A file missing after a
   data step that ran and did not skip fails the job.
7. `npm run data -- --check-fresh --data-dir data` on `main`, also on a skip, so a board that stopped
   updating fails the job.
8. Every later step but the last has `if: steps.data.outputs.skip != 'true'`.
9. `if [ -f scripts/render-cards.tsx ]; then npm run cards; fi` (FR-006: render cards when 005 has
   merged).
10. `npm run build`.
11. **Secret scan**: `grep -rqF` each secret over `out` and `DATA_DIR`. A hit fails the job.
12. **Deploy**: `npx --no-install wrangler pages deploy out --project-name=$PAGES_PROJECT --branch=<main or ref name> --commit-hash=$GITHUB_SHA`,
    with the Cloudflare secrets in `env`. `PAGES_PROJECT` is a job-level `env` constant in the workflow (deployment infra, not tuning); the operator confirms the name (hub-requests OP-2).
13. **Commit data** (schedule and dispatch, and only when `github.ref == 'refs/heads/main'`), after the
    deploy: a worktree at `$RUNNER_TEMP/data-worktree` (orphan `data` when there is no branch yet) gets
    the 5 files; if `git status --porcelain` is non-empty, commit `data: <asOf>` or
    `data: manual <asOf> [<signal>]` as `github-actions[bot]`, and push to `data`.
14. Append `deployed` and `committed` to `$GITHUB_STEP_SUMMARY`.
15. **Fail if partial**: `if: steps.data.outputs.partial == 'true'`, then `exit 1`.

## Guarantees
- A source failure means deploy and commit, then a red job (FR-008).
- An invalid board, invalid human input or missing secret means a red job and no commit or deploy.
- A deploy failure means a red job and no data commit, so every data commit has been deployed and a
  skipped run never needs to redeploy. The next cron run, inside the slot window, serves the slot again.
- No `${{ inputs.* }}` or `${{ secrets.* }}` inside any `run:` body, only in `env:`.
- Non-main refs never commit data. They deploy to a preview branch.
