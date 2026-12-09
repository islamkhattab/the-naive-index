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
- `concurrency: { group: refresh, cancel-in-progress: false }`.
- `timeout-minutes: 5`, `runs-on: ubuntu-latest`.
- Actions pinned to full commit SHAs, each with a version comment: `actions/checkout` v5,
  `actions/setup-node` v5, `actions/cache` v4. The builder resolves each SHA with
  `gh api repos/<owner>/<repo>/commits/<tag> --jq .sha`.

## Steps (in order)
1. Checkout `main` (`persist-credentials: false`).
2. **Secrets present**: fail if `CLOUDFLARE_API_TOKEN` or `CLOUDFLARE_ACCOUNT_ID` is empty, and if
   `FRED_API_KEY` is empty on non-push events. Values are referenced only as `env:` and tested with
   `[ -n "$X" ]`, never echoed.
3. Prepare the `data` branch as a git worktree in `_data` (research R8): fetch it with the job token when it
   exists, otherwise create an orphan branch (not on push events). The job token is passed to git as an
   `http.extraheader`, never in a URL.
4. `setup-node` (`.nvmrc`, `cache: npm`), cache `.next/cache`, `npm ci`.
5. **Data** (schedule and dispatch only), `id: data`:
   - `env`: `FRED_API_KEY`, and `HUMAN_*: ${{ inputs.* }}`;
   - runs `npm run data -- --live --data-dir _data [--manual]`;
   - a wrapper maps exit 10 to `skip=true`, exit 3 to `partial=true`, and any other non-zero exit to
     a failed step.
6. Every later step has `if: steps.data.outputs.skip != 'true'`.
7. Copy `_data/{latest,history,human}.json` into `data/`.
8. `npm run data -- --check-fresh --data-dir data` (production deploys only: `github.ref == 'refs/heads/main'`).
9. `if [ -f scripts/render-cards.tsx ]; then npm run cards; fi` (FR-006: render cards when 005 has
   merged).
10. `npm run build`.
11. **Secret scan**: `grep -rqF` each secret over `out` and `_data`. A hit fails the job.
12. **Commit data** (schedule and dispatch, and only when `github.ref == 'refs/heads/main'`): in
    `_data`, if `git status --porcelain` is non-empty, run `git add *.json`, commit
    `data: <slot or manual> [<signal>]` as `github-actions[bot]`, and push to `data`.
13. **Deploy**: `npx --no-install wrangler pages deploy out --project-name=$PAGES_PROJECT --branch=<main or ref name> --commit-hash=$GITHUB_SHA`,
    with the Cloudflare secrets in `env`. `PAGES_PROJECT` is a job-level `env` constant in the workflow (deployment infra, not tuning); the operator confirms the name (hub-requests OP-2).
14. Append `committed` and `deployed` to `$GITHUB_STEP_SUMMARY`.
15. **Fail if partial**: `if: steps.data.outputs.partial == 'true'`, then `exit 1`.

## Guarantees
- A source failure means commit and deploy, then a red job (FR-008).
- An invalid board, invalid human input or missing secret means a red job and no commit or deploy.
- A deploy failure means a red job, with the data already committed.
- No `${{ inputs.* }}` or `${{ secrets.* }}` inside any `run:` body, only in `env:`.
- Non-main refs never commit data. They deploy to a preview branch.
