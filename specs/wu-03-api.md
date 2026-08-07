# WU-03 · Control-plane API + event stream

**Status detail:** ready · **Depends on:** WU-02

## Goal

The full HTTP/WS surface the dashboard needs. After this WU the product is
drivable end-to-end with curl + a WS client.

## Requirements

### REST (`/api`, JSON, zod-validated bodies, typed error envelope)

| Method & path | Behavior |
|---------------|----------|
| `GET /agents` | list, filters: `status`, `profile`, `q` (name/task substring) |
| `POST /agents` | body: `SpawnDraft`; creates `count` agents (1–8, suffixed `-01…`), returns them; emits `FleetEvent` per agent |
| `GET /agents/:id` | full agent incl. memory + metrics |
| `PATCH /agents/:id` | update mutable config: the whole `AgentConfigPatch` (name, task, profile, provider, model, region, harness, trigger, schedule, claudeMd, tools, temperature, memoryType) — widened from name/claudeMd/tools/schedule/model in WU-15, which needs every configurator field to round-trip. Patching `trigger`/`schedule` re-arms an idle/scheduled agent; see wu-15 Decisions |
| `DELETE /agents/:id` | remove (must be non-active or `?force=1`) |
| `POST /agents/:id/actions` | body `{ action: 'wake'\|'pause'\|'restart'\|'stop'\|'kill' }`; applies the state machine of `01-domain-model.md`; invalid transitions → 409 |
| `POST /agents/actions` | bulk: `{ ids: string[], action }`; per-id results |
| `GET /agents/:id/logs?n=100` | log tail |
| `GET /agents/:id/memory` · `PUT …/memory` (import/replace) · `DELETE …/memory` (clear) · `GET …/memory/history` | memory ops, each version++ and event-emitting |
| `POST /agents/:id/handoff` | `{ toId }`: move memory source→target per domain model; 409 if source empty or self |
| `GET /fleet/summary` | counts by status/profile, health segments, 24h stats (tasks completed, errors, tokens, spawns) |
| `GET /fleet/events?n=60` | recent feed |
| `GET /catalogs` | providers/models/scaffolds/sandboxes/tools/presets from shared |

In WU-03, actions only mutate DB state + emit events (no real execution —
orchestrator arrives in WU-04 and subscribes to these same actions via an
internal `ActionBus`; design the handler so WU-04 can attach without changing
routes).

### WebSocket (`/ws`)

- Single channel; server pushes typed messages:
  `{ kind: 'agent-updated', agent }`, `{ kind: 'log', entry }`,
  `{ kind: 'event', event }`, `{ kind: 'summary', summary }`.
- Client → server: `{ kind: 'subscribe-logs', agentId }` /
  `unsubscribe-logs` (log lines for non-subscribed agents are not pushed;
  status/events always are).
- Heartbeat ping/pong every 30s; server tolerates reconnects.

## Out of scope

Real/simulated execution, schedule firing, auth (WU-10 adds token auth in
front of this surface).

## Acceptance criteria

- [ ] Vitest integration tests (fastify `inject` + temp DB) for every route:
      happy path + validation failure + state-machine 409s.
- [ ] WS test: connect, spawn an agent via REST, receive `agent-updated` and
      `event` frames; subscribe-logs then append log via repo → receive `log`
      frame.
- [ ] Handoff test: memory moves, both agents' versions bump, both logs and
      the feed record it.
- [ ] Error envelope is consistent: `{ error: { code, message, details? } }`.

## Verification

```sh
pnpm test --filter server
pnpm dev &
curl -s localhost:4177/api/catalogs | head
curl -s -X POST localhost:4177/api/agents -d @docs/examples/spawn-coding.json -H 'content-type: application/json'
npx wscat -c ws://localhost:4177/ws   # observe frames while issuing actions
```

## Decisions

- Spawn naming matches the prototype, not the ambiguous spec wording: `count`
  = 1 keeps the bare name; only `count` > 1 gets `-01…-0n` suffixes. Blank
  name falls back to `<profile>-agent`.
- Route handlers stay thin: all mutation behavior (spawn, actions, memory
  ops, handoff) lives in `services/agents.ts`, which writes repos, appends
  prototype-style log/feed lines, and publishes bus frames. WU-04's
  orchestrator subscribes to the same bus (`action` channel) without route
  changes — this is the ActionBus the spec asked to design for.
- The pure state machine (`actionTransition`) plus schedule helpers
  (`scheduleSummary`, `cronEstimateSec`, `estimateNextRunSec` — deterministic
  prototype ports, real evaluation still WU-07) and the WS frame schemas live
  in `packages/shared` so web/UI WUs consume the same types.
- `restart` intentionally works from ANY status (matches the domain-model
  table "unhealthy / any → active"), so only `wake`/`stop` (and `pause` on
  paused) can 409.
- Summary `last24h` counts come from `fleet_events` within 24h; `tokensK` is
  the cumulative sum over agent metrics (real rollups are WU-10; noted in
  `protocol.ts`).
- `DELETE /agents/:id` emits its feed event directly (agent row is gone, so
  no log line); events table having no FK (WU-02 decision) is what lets the
  feed retain removed agents.
- `PUT /memory` (import) logs `⇧ memory imported`, clear logs `⊘ memory
  cleared`, handoff logs `⇄ …` on both sides — copied from the prototype's
  applyImportMemory/clearMemory/doHandoff verbatim.
