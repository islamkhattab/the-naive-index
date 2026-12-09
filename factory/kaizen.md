# Kaizen: improvements to the line

Record a problem here when the factory itself produced it: a wrong escalation, a missed defect, wasted rounds or an expensive station. Each entry ends in a permanent fix: an agent file, a hook, a config change, a lint rule or a test.

| Date | Stream | What went wrong on the line | Fix (file) | Status |
|---|---|---|---|---|

## 2026-12-09: hub sync onto stream branches
- **What happened:** a multi-commit `git cherry-pick` stopped on a conflict, and a chained `git commit -a` committed conflict markers on s1-scoring. I caught it the same turn and repaired it by checking out the hub-owned files from `mvp`.
- **Fix to the line:** sync hub-owned files onto a stream with `git checkout mvp -- <hub-owned paths>`, never with cherry-pick chains. Never chain a commit after a cherry-pick in one command. Afterwards, `git diff --stat mvp <branch>` must list only stream-owned files.

## 2026-12-09: stale preview server gave a false evaluator FAIL
- **What happened:** the round-1 evaluator left `serve-out.mjs 3013` running from its old clone. Playwright's `reuseExistingServer` picked that server up in round 2, so the round-2 e2e tested the old build: a false FAIL with 4 tests.
- **Fix to the line:** `playwright.config.ts` now reuses a server only with `PW_REUSE_SERVER=1`. Evaluator briefs use a new port each round and stop their server before returning. Before trusting a disputed verdict, check the port (`lsof -iTCP:<port>`) against the clone's tip.

## 2026-12-09: a stream carried the hub ledger and blocked its own merge
- **What happened:** s1 synced `factory/board.md` from mvp in an early hub sync. The ledger moved on mvp afterwards, so the merge queue hit a conflict on a file the stream never meant to change. The fix (re-sync the ledger on the branch) produced a new SHA, so the operator had to approve twice.
- **Fix to the line:** hub syncs onto a stream never include `factory/**`. Before the merge queue runs, the hub checks `git diff --stat mvp <branch> -- factory/` and restores any factory file on the branch from mvp *before* asking the operator for approval, so the approved SHA is the one that merges.

## 2026-12-09: hub edits to a file a stream replaces cause merge conflicts
- **What happened:** the hub patched the I0 `components/Evidence.tsx` placeholder twice after s3 had branched. s3 rewrote the file, so the merge conflicted. The fix was to restore the placeholder to its branch-point version just before the merge.
- **Fix to the line:** once a stream owns a placeholder file, the hub doesn't edit it. If a hub contract change breaks the placeholder, the hub loosens it in the smallest way outside that file. If it can't, it records the change in the stream's hub-requests so the stream's version absorbs it.
