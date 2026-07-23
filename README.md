# nauarch

> ναύαρχος — *nauarch*: commander of a fleet.

**nauarch** is an agent control plane: a local-first dashboard and orchestrator
for spawning, scheduling, supervising, and giving memory to a fleet of AI
agents. The UI ships under the display name **FLEETCTL**.

Status: **spec phase**. The product exists today as a high-fidelity interactive
prototype ([`prototype/Fleet Control.html`](prototype/) — open it in a browser)
plus a full set of implementation specs. Real implementation proceeds one unit
of work (WU) at a time — see [`ROADMAP.md`](ROADMAP.md).

## What it will be

- **Fleet view** — live grid of agents: status, current task, progress,
  streaming logs, metrics (tasks done, error rate, tokens, latency).
- **Spawn** — create agents from profile presets (coding / research / support)
  with an editable CLAUDE.md, tool permissions, provider + model, schedule
  (on-demand / interval / cron / continuous).
- **Runners** — agents execute via pluggable drivers. First real driver:
  **Claude Agent SDK** (headless Claude Code sessions). A simulated driver
  exists as the control plane's test harness.
- **Memory bank** — persistent per-agent memory with versioning,
  export/import, and agent→agent handoff.

## Stack

TypeScript monorepo (pnpm workspaces):

| Package | Role |
|---------|------|
| `apps/web` | Vite + React SPA — the FLEETCTL dashboard |
| `apps/server` | Fastify — REST API, WebSocket event stream, orchestrator, scheduler |
| `packages/shared` | Domain types + zod schemas (single source of truth) |

Persistence: SQLite via Drizzle. Local-first, single operator.

## Repo map

```
prototype/   frozen design prototype + extraction script (design/behavior source of truth)
specs/       product vision, domain model, one spec per unit of work
ROADMAP.md   ordered units of work with status — start here each session
CLAUDE.md    conventions + the session workflow for carrying work forward
```
