# Lessons register

Lessons carried over from madar and fixo, plus lessons from this line (added by kaizen). Each one is a day-0 rule here.

| ID | Lesson | Rule here |
|---|---|---|
| L18 | Screens designed in the middle of implementation got their layouts rewritten three times | A UI spec links its `docs/designs/*.dc.html` screen, or names the pattern it reuses, before tasks are generated (constitution principle 9) |
| L19 | All tests were green, yet testing on a real device found four bugs | A walkthrough by someone other than the author gates every merge to `main`. Here that is the evaluator, plus UAT on `mvp` |
| L22 | Generating plan and tasks in the same session as specify/clarify caused drift | The planner runs in a fresh session after the spec is committed |
| L23 | Re-staging reworked code over a batch under review made the review unrecoverable | Agents commit only on their own stream branch. Each review round is its own commit. Only the operator touches `main` |
| F1 | An agent grading its own work praises it | The builder never grades its own work. A read-only evaluator collects its own evidence |
| F2 | Parallel branches collide on shared files | Collision analysis before any stream starts; a hub-owned file list; hub requests; a merge queue that re-runs checks on the merged result |

## Added by kaizen
