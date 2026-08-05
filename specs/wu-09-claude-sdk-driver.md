# WU-09 · Claude Agent SDK driver — the first real runner

**Status detail:** needs-refinement (refine against current Claude Agent SDK docs at session start — API surface moves) · **Depends on:** WU-04, WU-07

## Goal

The moment nauarch becomes real: agents with scaffold `claude-code` execute as
headless Claude Code sessions via the **Claude Agent SDK** (TypeScript), with
real logs, tokens, results, and memory checkpoints flowing through the
existing pipeline. No orchestrator/UI changes should be needed — this is the
payoff of the WU-04 driver interface.

## Requirements

- `runners/claude-sdk.ts` implementing `AgentRunner`:
  - One SDK session per run. Workspace dir per agent
    (`.data/workspaces/<agentId>`, configurable; task may specify an existing
    repo path).
  - Agent's `claudeMd` written to the workspace `CLAUDE.md`; task string is
    the prompt.
  - Tool permissions: map the 12-tool catalog to SDK permission config
    (`bash`→Bash, `file_edit`→Edit/Write, `code_search`→Grep/Glob, `git`→Bash(git),
    `web_search`→WebSearch, …; unmappable tools (kb/email/slack/sql) are
    no-ops in v1 — document per-tool mapping during refinement).
  - Stream SDK events → `RunnerEvent`s: assistant/tool activity → log lines
    (concise, prototype-style), token usage → metrics, result → completed
    (or failed with mapped error).
  - `pause` = OS-level SIGSTOP/SIGCONT of the session process if the SDK
    lacks native pause (decide during refinement); `stop` = graceful
    interrupt; `kill` = process kill.
  - Model from `agent.model` (update the anthropic catalog to current model
    ids in this WU). Auth resolved through `ctx.credentials` (the WU-04
    resolver — env/Claude Code credentials in v1, Keychain via WU-11 later;
    never read `process.env` in the driver); fail the run with a clear
    `auth` taxonomy error if absent.
- Memory: on run completion (and periodically if feasible), have the session
  append durable learnings to a `MEMORY.md` in the workspace via the system
  prompt contract; driver reads it → `memory-checkpoint` events. (Refine the
  exact contract at session start.)
- Sandbox: `local-shell` = direct process. `container` = stretch goal
  (run session inside Docker with the workspace mounted) — if deferred,
  record in Decisions and keep `container` selectable but sim-driven.
- Safety rails: per-run token budget + wall-clock timeout (config), exceeded →
  failed with taxonomy error; SDK permission mode must not allow arbitrary
  root-filesystem writes outside the workspace by default.
- Driver registry: `claude-code` scaffold → this driver unless
  `NAUARCH_SIM_ONLY=1`.

## Out of scope

Other providers/scaffolds, remote execution, multi-turn interactive
conversations with a running agent (backlog: "operator chat").

## Acceptance criteria

- [ ] Demo path: spawn a coding agent whose task is "clone <sample repo> and
      fix the failing test" (or run against a prepared local fixture repo) →
      real log lines stream to the detail panel, tokens accrue, completion
      flips status, `MEMORY.md` learnings appear in the memory bank.
- [ ] Scheduled real agent fires via WU-07 and completes unattended.
- [ ] pause/resume/stop/kill each verified against a live session.
- [ ] Missing credentials → `unhealthy` with actionable error, not a crash.
- [ ] Timeout + token budget enforcement tested (tiny budget → taxonomy
      failure).
- [ ] Sim driver still passes its whole WU-04 suite (no interface drift).

## Verification

Integration test gated behind `NAUARCH_E2E=1` (spends real tokens; excluded
from default `pnpm test`), plus the manual demo path above recorded as a
checklist in this spec during the session.

## Decisions

_(record deviations here during implementation)_
