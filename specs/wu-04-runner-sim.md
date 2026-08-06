# WU-04 · Runner abstraction + orchestrator + simulated driver

**Status detail:** ready · **Depends on:** WU-03

## Goal

The execution heart of the control plane: a driver interface any runner can
implement, an orchestrator that supervises running agents and applies the
state machine, and a simulated driver that makes the whole system live
end-to-end before any real agent exists.

## Requirements

### `AgentRunner` interface (`packages/shared` or `apps/server/src/runners/types.ts`)

```ts
interface AgentRunner {
  readonly kind: string;                       // 'sim' | 'claude-sdk' | …
  start(ctx: RunContext): RunHandle;           // begin one run (one task)
}
interface RunHandle {
  events: AsyncIterable<RunnerEvent>;          // log | progress | memory-checkpoint
                                               // | metrics | completed | failed
  pause(): Promise<void>; resume(): Promise<void>;
  stop(): Promise<void>;                       // graceful
  kill(): Promise<void>;                       // forced
}
// RunContext: agent snapshot (claudeMd, tools, model, sandbox, task, memory
// content) + emit sink + workspace dir
```

Design rule: the orchestrator owns ALL DB writes and event emission; drivers
only yield `RunnerEvent`s. Drivers must never import repos.

Two forward-compatibility seams (consumed by WU-11/12/13 — cheap now,
expensive to retrofit):

- `RunContext` includes `credentials: CredentialsResolver`
  (`resolve(provider): Promise<string | undefined>`) injected by the
  orchestrator. v1 implementation is env-var backed (`ANTHROPIC_API_KEY`, …);
  WU-11 swaps in the Keychain-backed secrets store with no driver changes.
  Drivers must never read `process.env` directly.
- The scaffold→driver registry must admit several real drivers side by side
  (WU-09 `claude-code`, WU-12 `custom-loop`), and executability checks
  consult catalog data (`EXECUTABLE_SCAFFOLDS` / `EXECUTABLE_PROVIDERS` in
  `packages/shared`), never hardcoded provider or scaffold lists.

### Orchestrator (`apps/server/src/orchestrator.ts`)

- Subscribes to the WU-03 `ActionBus`: `wake`/`restart` acquire a runner for
  the agent's scaffold (registry: scaffold key → driver; unknown/unexecutable
  scaffolds → 409 `SCAFFOLD_NOT_EXECUTABLE`), `pause`/`stop`/`kill` control
  the live handle. Continuous-trigger agents get a new run started on
  completion; ondemand go idle; scheduled re-arm (nextRun recomputed —
  placeholder until WU-07 lands real evaluation).
- Consumes `RunnerEvent`s → repo writes + WS pushes: log lines, progress,
  status transitions (incl. `failed` → `unhealthy` with the error string),
  memory checkpoints (version++), metrics updates (tasksDone, tokens,
  latency).
- Crash-safety: on server boot, any agent stuck `active` in the DB is marked
  `unhealthy` with error `server restarted mid-run` (real resumption is a
  backlog item).
- Concurrency cap: max N simultaneous active runs (config, default 8);
  excess wakes queue FIFO and surface status via an event.

### Simulated driver (`runners/sim.ts`)

- Deterministic-by-seed reimplementation of the prototype's tick behavior
  (see `app.dc.js: tick()/streamLine()/pickError()`): emits a log line most
  seconds, progress increments, occasional memory checkpoint, ~1% failure
  with a prototype-style error (`rate limit exceeded (429)`, `tool timeout
  after 30s`, …), completion at progress 100 with realistic elapsed times.
- Speed multiplier via config so tests run fast (`simSpeed: 50`).
- Used automatically when `agent.harness.scaffold !== 'claude-code'` or when
  `NAUARCH_SIM_ONLY=1` (dev default until WU-09).

## Out of scope

Real schedule evaluation (WU-07), Claude Agent SDK driver (WU-09), UI.

## Acceptance criteria

- [x] Wake an agent via REST → status `active`, log frames stream over WS,
      progress rises, run completes → `tasksDone`+1 and status per trigger
      type (ondemand→idle, continuous→new run starts).
- [x] `pause` freezes emission and sets `paused`; `restart` from `unhealthy`
      clears error and starts a fresh run; `kill` → `unhealthy·terminated by
      operator`. All verified in an integration test at high `simSpeed`.
- [x] Induced sim failure lands the agent in `unhealthy` with a taxonomy
      error string, feed event `lvl: 'err'`.
- [x] Boot-recovery test: agent forced `active` in DB, server restart marks
      it `unhealthy`.
- [x] Concurrency cap test: N+2 wakes → N active, 2 queued, queue drains.

## Verification

```sh
pnpm test --filter server
pnpm dev &   # then: spawn + wake via curl, watch `npx wscat -c ws://localhost:4177/ws`
```

## Decisions

1. **`RunContext` carries no emit sink.** The requirement listed both
   `RunHandle.events` and an emit sink in the context; two paths for the same
   data invite drift, so `RunHandle.events` is the single channel. Drivers push
   into an internal `createEventChannel()` (`runners/channel.ts`) that backs it.
   `RunContext` instead carries `runId`, the agent snapshot, `memory`,
   `workspaceDir`, `credentials` and `seed`.

2. **Unexecutable scaffolds simulate; 409 is for scaffolds that claim to
   execute and cannot.** The requirements conflict here: the orchestrator
   section wants `409 SCAFFOLD_NOT_EXECUTABLE` for unexecutable scaffolds,
   while the sim section wants those very scaffolds simulated automatically.
   Resolution in `runners/registry.ts`, all catalog-driven:
   - `simOnly` (dev default until WU-09) → everything simulates, no 409;
   - scaffold absent from `EXECUTABLE_SCAFFOLDS` → simulated (it is fleet
     configuration, not a real runtime);
   - scaffold in `EXECUTABLE_SCAFFOLDS` with no registered driver, or an
     unknown scaffold → `409 SCAFFOLD_NOT_EXECUTABLE`;
   - executable scaffold whose provider is absent from `EXECUTABLE_PROVIDERS`
     → `409 PROVIDER_NOT_EXECUTABLE` (added; the spec named only the scaffold
     code).
   The check runs in `applyAction` *before* the status write, so a rejected
   wake leaves the agent untouched.

3. **Queued agents stay `active`.** The domain model has no `queued` state and
   `applyAction` sets `active` before the orchestrator sees the action. Excess
   wakes therefore hold `active` while they wait, and the queue is surfaced as
   a log line plus a `status` feed event (`queued · position N`), per "surface
   status via an event". `orchestrator.queuedIds()` exposes the queue for
   tests. An agent paused, stopped or killed while queued is dropped when its
   slot opens.

4. **Spawn starts continuous runs.** The ActionBus only carries operator
   actions, so a `continuous` agent spawned `active` would have had no run
   behind it. `spawnAgents` now emits a `spawned` bus frame and the
   orchestrator starts a run for any spawned agent that is `active`.

5. **A paused run keeps its concurrency slot.** It is still resident and
   resumable in place; `wake` on a paused agent with a live handle resumes that
   run rather than starting a new one. `restart` always kills the live handle
   and starts a fresh run.

6. **`errRatePct` is not updated here.** Only `tasksDone`, `tokensK`,
   `latencyMs` and `cpuPct` come from runner telemetry; error-rate and uptime
   rollups need history queries and belong to WU-10's "metrics rollups".

7. **Sim knobs are config, not seeds-by-luck.** `failureRate`, `checkpointRate`
   and `logRate` are configurable (prototype defaults 0.012 / 0.035 / 0.55), so
   tests induce a failure with `failureRate: 1` instead of hunting for a seed
   that happens to fail. Determinism still holds per seed
   (`hashSeed(agentId) ^ (config.sim.seed + runSeq)`).

8. **Boot recovery runs inside `buildApp`**, before the API serves traffic.
   Tests that seed *after* building therefore keep their seeded `active`
   agents; `app.test.ts` now builds against `:memory:` so a test run can never
   recover-and-mutate the dev database.
