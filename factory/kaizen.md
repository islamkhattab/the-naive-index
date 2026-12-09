# Kaizen: improvements to the line

Record a problem here when the factory itself produced it: a wrong escalation, a missed defect, wasted rounds or an expensive station. Each entry ends in a permanent fix: an agent file, a hook, a config change, a lint rule or a test.

| Date | Stream | What went wrong on the line | Fix (file) | Status |
|---|---|---|---|---|

## 2026-12-09: hub sync onto stream branches
- **What happened:** a multi-commit `git cherry-pick` stopped on a conflict, and a chained `git commit -a` committed conflict markers on s1-scoring. I caught it the same turn and repaired it by checking out the hub-owned files from `mvp`.
- **Fix to the line:** sync hub-owned files onto a stream with `git checkout mvp -- <hub-owned paths>`, never with cherry-pick chains. Never chain a commit after a cherry-pick in one command. Afterwards, `git diff --stat mvp <branch>` must list only stream-owned files.
