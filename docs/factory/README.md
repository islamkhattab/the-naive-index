# The factory: how The Naive Index gets built

This is the build process for The Naive Index. It is a defined, repeatable line: each spec goes through stations staffed by agents in isolated worktrees, an agent that did not build the work verifies it, the result merges one branch at a time, and every run is recorded so the line itself can improve.

It combines two sources:
- **Madar's hub-and-streams method.** Write every spec first, review them, map collisions, build shared groundwork, then run one background agent per spec and merge in a fixed order.
- **The "AI software factory" pattern.** Stations, independent inspection, andon hooks, hard escalation rules, a merge queue, run records and kaizen.

The constitution (principle 10) and `CLAUDE.md` rule 10 bind this process.

## Roles
| Role | Who | Writes code? |
|---|---|---|
| **Operator** | The human (Islam) | No. Approves specs, reviews escalations, merges to `main`, pushes, deploys |
| **Hub** | The main Claude session (Opus) | Specs, I0 skeleton, hub requests, kaizen. Never writes a stream's code |
| **Planner** | `.claude/agents/planner.md` | No. Writes plan, tasks and analysis for one stream |
| **Builder** | `.claude/agents/builder.md` | Yes, in its own worktree only |
| **Evaluator** | `.claude/agents/evaluator.md` | No. Read-only inspector that gathers its own evidence |
| **Reviewers** | `pr-review-toolkit` agents | No |
| **FP filter** | `.claude/agents/fp-filter.md` | No. Confirms or rejects each review finding against the code |
| **Fixer** | A builder session, given the confirmed findings | Yes, in the same worktree |
| **QA agent** | A Sonnet agent with Playwright and chrome-devtools | No. Runs UAT on `mvp` |

## The line
```
spec (main) ─► collisions ─► I0 on mvp ─► per stream:  planner ─► builder ─► evaluator ─► review ─► fp-filter ─► fixer
                                                          (Opus)    (Sonnet)  (Sonnet)    (≤3 rounds)            │
                                                                                                                  ▼
                                    main ◄─ operator OK ◄─ UAT on mvp ◄─ merge queue ◄─ approve (script: MERGE / ESCALATE)
```

| # | Station | Where in this repo |
|---|---|---|
| 1 | **Intake** | One spec per stream: `specs/00N-*/spec.md`, written by the hub with `/speckit-specify` |
| 2 | **Ledger** | `factory/board.md`. Only the hub (or `scripts/factory.mjs board`) updates it |
| 3 | **Work order** | The spec. Each acceptance scenario ends with `(check: unit \| e2e \| screenshot \| lighthouse \| manual)` |
| 4 | **Isolated stations** | One git worktree per stream (`isolation: worktree`), branches `s1-…` to `s5-…` off `mvp` |
| 5 | **Builders** | Planner (plan, tasks, analyze), then builder (implement). Both run in fresh sessions. Each rework round gets a new session |
| 6 | **Inspection** | The evaluator never saw the build. It re-runs the checks, takes screenshots, writes its own probes and produces verdict JSON |
| 7 | **Gates** | Andon hooks (`.claude/hooks/check-edit.sh`, `builder-gate.sh`), then `factory.mjs approve`, then the merge queue `scripts/factory-merge.sh` |
| 8 | **Measurement** | `factory/runs/<stream>.json` and `factory/kaizen.md` |

## Model routing (token budget)
Pay for judgement, not for typing. Anything deterministic is a script and costs zero tokens. Start on the cheaper model and move up only when something fails. The agent frontmatter fixes these choices, so they don't depend on memory.

| Station / role | Model | Effort |
|---|---|---|
| Hub: specs, collisions, I0, question gate, disputes, kaizen | Opus | default |
| Spec review: domain review of 001 (math) | Opus | medium |
| Spec review: domain review of 004/005; UI/UX review of 002/003/005 | Sonnet | medium |
| Planner | Opus | medium |
| Builder | Sonnet | medium |
| Builder escalation, after 2 evaluator FAILs on the same criterion | Opus | medium |
| Evaluator | Sonnet | low |
| code-reviewer and silent-failure-hunter | Sonnet (Opus for s1 and s4) | low |
| pr-test-analyzer | Sonnet | low |
| comment-analyzer | Haiku | low |
| FP filter | Sonnet | low |
| Fixer | Sonnet | medium |
| Approve, merge queue, ledger, run records, hooks | scripts | none |
| UAT QA agent | Sonnet | medium |

**Rules that save tokens:**
- Briefs give paths and IDs, never pasted file contents.
- Return contracts:
  - Builder: a report of at most 10 lines (`TICKET / TESTS / NOTES`).
  - Evaluator: verdict JSON only.
  - Reviewers: at most 10 findings.
  - The hub reads run records and disputed findings, never full diffs.
- Pacing: at most 3 streams run in parallel. Wave 2 waits for wave 1. Every loop is capped at 3 rounds.
- `factory/runs/*.json` records the model and round count for each station. Kaizen re-routes any station that costs a lot and finds little.

## Gates and the stop cord
- **`check-edit.sh`** (PostToolUse on `Edit|Write`, `.ts`/`.tsx` files): runs a fast `tsc --noEmit`. A type error is fed straight back to the agent.
- **`builder-gate.sh`** (SubagentStop, builder only): blocks the builder from finishing while `npm run check` fails or work is uncommitted. It gives up after 3 blocks so it cannot loop forever.
- **`factory.mjs approve <branch>`**: checks the diff against `factory/config.json`:
  - It returns ESCALATE if the diff touches any `escalate` path or is larger than `maxDiffLines`.
  - Otherwise it returns MERGE.
  - ESCALATE goes to the operator with the evaluator's evidence and a short summary of the diff.
- **`factory-merge.sh <branch>`**: the merge queue.
  1. Merges one branch into `mvp` without committing.
  2. Re-runs check, e2e and build on the combined code.
  3. Commits only if all three pass; otherwise it aborts the merge.

## Question gate
When a planner or builder is unsure about anything the spec does not settle, it stops and returns numbered questions. The hub either answers them or takes them to the operator. Then the hub resumes the same agent with SendMessage. Agents never guess about product behavior.

## Hub requests
A stream never edits a hub-owned file (see `docs/factory/collisions.md`). Instead, it adds a numbered entry to `specs/00N-*/hub-requests.md` with the reason and the exact change it needs. The hub applies the change on `mvp` and marks the entry **Done (sha)**. The stream then rebases.

## Review loop (per stream)
1. Reviewers run in parallel, using the models in the routing table. `security-guidance` also runs on s4.
2. The FP filter checks each finding against the code and returns the confirmed list.
3. The fixer applies the confirmed findings, and the evaluator runs again on the result.
4. Stop rule:
   - At most 3 rounds, or stop earlier once no "important" finding is left.
   - A finding still disputed after round 2 goes to the operator.
   - New scope goes to `DEFERRED.md`.

## Merge plan
- Stream branches come off `mvp` and merge back into `mvp`, never into `main`.
- Wave 1 merges in the order 001 → 003 → 002. Wave 2 merges 004 → 005.
- After each merge, the next stream rebases onto `mvp`.
- `mvp` goes to `main` only after UAT passes and the operator says so.

## Outer loop and kaizen
- **UAT on `mvp`:** test cases go in `docs/factory/uat.md`, results in `docs/factory/uat-results.md`. It covers:
  - both widths, keyboard and aria checks, Lighthouse gates;
  - X and LinkedIn inspector checks for the OG card;
  - a live FRED dry run, including one source broken on purpose.
- **Kaizen:** a finding that repeats becomes a permanent check (a CLAUDE.md rule, a hook, a lint rule or a test) and is logged in `factory/kaizen.md`. A fix to an agent file improves every stream after it.

## Human gates (always the operator)
- Approving each spec.
- Any ESCALATE.
- Merging `mvp` into `main`.
- Pushing.
- Cloudflare account, Pages project and DNS.
- GitHub secrets.
- Enabling the cron.
- The FRED key for the dry run.
