# WU-10 · Hardening & release readiness

**Status detail:** needs-refinement · **Depends on:** WU-05–09

## Goal

nauarch is safe, configurable, observable, and startable by a stranger from
the README.

## Requirements

- **Auth**: single operator token (`NAUARCH_TOKEN`, generated on first boot
  and printed once) required by REST + WS; web app token entry stored
  locally. Server still binds `127.0.0.1` by default; binding `0.0.0.0`
  requires the token to be explicitly set.
- **Config**: one typed config module (env + optional `nauarch.config.json`):
  port, DB path, concurrency cap, sim speed, grace window, token budgets,
  workspace root. `.env.example` complete. API keys are explicitly NOT
  config — they belong to the WU-11 secrets store; config may only hold
  non-secret connection settings (e.g. WU-13's Ollama base URL).
- **Error taxonomy**: shared enum (`rate-limit`, `timeout`, `oom`, `auth`,
  `upstream`, `context-overflow`, `sandbox-crash`, `loop-guard`,
  `operator-kill`, mirroring the prototype's `pickError()` list) used by all
  drivers; unhealthy cards show taxonomy class + raw message; feed/metrics
  group by class.
- **Metrics rollups**: 24h stats computed from `fleet_events` (tasks
  completed, error count, tokens, spawns) replacing any placeholder; error
  rate per agent from real run history.
- **Lifecycle**: graceful shutdown (stop runners, flush events, close DB);
  `pnpm start` production mode (built web served by Fastify static).
- **Docs**: README quickstart (clone → pnpm install → migrate → dev → spawn
  first real agent), config reference, troubleshooting (auth, ports, DB).
- Housekeeping: log retention (cap `agent_logs` rows per agent, prune job),
  DB backup note.

## Out of scope

Multi-user, TLS/reverse-proxy guides, telemetry/analytics.

## Acceptance criteria

- [ ] Fresh clone on a clean machine profile: README quickstart works
      verbatim to the WU-09 demo.
- [ ] All REST/WS calls without token → 401; with token → OK (tests).
- [ ] Induced driver failures of each taxonomy class render distinctly and
      roll up into summary stats.
- [ ] `pnpm start` serves the built SPA + API from one process; Ctrl-C
      shuts down gracefully (verified: no orphan sessions, WAL clean).
- [ ] Log prune job keeps per-agent rows under the cap (test).

## Verification

Fresh-clone walkthrough + `pnpm test` full suite + kill-signal test.

## Decisions

_(record deviations here during implementation)_
