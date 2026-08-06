# 00 · Product vision

## One-liner

nauarch (UI name: **FLEETCTL**) is a local-first control plane for a fleet of
AI agents: spawn them from profiles, schedule them, watch them work live,
manage their memory, and intervene — from one dark, dense, terminal-grade
dashboard.

## Problem

Running more than one autonomous agent today means scattered terminal windows,
ad-hoc cron jobs, and no shared view of what is running, stuck, or burning
tokens. There is no "ops console" for agents the way there is for containers.

## Who it's for

A single operator (initially: the project owner) running agents on their own
machine — coding agents against real repos, research agents, support/triage
agents — who wants k9s/htop-grade situational awareness and control.

## Product pillars

1. **See everything** — one fleet view: status, current task, progress, live
   logs, error states, cost-relevant metrics (tokens, latency, error rate).
2. **Spawn deliberately** — agents are born from explicit configuration:
   profile preset, CLAUDE.md instructions, tool permissions, provider + model,
   harness (scaffold + sandbox), and a trigger (on-demand / scheduled /
   continuous).
3. **Agents are supervised processes** — wake, pause, restart, stop, kill;
   unhealthy agents surface their error and can be restarted; schedules fire
   even after a server restart.
4. **Memory is a first-class asset** — per-agent persistent memory with
   versions; exportable, importable, clearable, and transferable between
   agents (handoff).
5. **Runners are pluggable** — the control plane doesn't care what executes
   the agent. Drivers implement a small interface. v1 ships a simulated
   driver (test harness) and the **Claude Agent SDK driver** (real headless
   Claude Code sessions).

## v1 scope

- Single operator, single machine, one server process + one SPA.
- SQLite persistence; fleet state survives restarts.
- Profiles: coding, research, support (presets for tools + CLAUDE.md).
- Real execution via Claude Agent SDK driver (Anthropic only in v1).
- Scheduling: on-demand, fixed interval, cron, continuous.
- Memory bank with export/import/clear/handoff.
- Visual language of the agent configurator: Chakra Petch + JetBrains Mono,
  `#000` ground, amber `#f5b301` accent, chamfered panels, and pixel-art unit
  sprites encoding each agent's configuration. One design system across every
  surface — see [02-design-system.md](02-design-system.md) and
  [03-unit-identity.md](03-unit-identity.md). (This replaced the fleet
  prototype's IBM Plex Mono / `#0c0d0f` / `#4cd07d` look before any UI was
  built.)
- The agent configurator is the single creation and configuration flow;
  the dashboard, memory bank and settings are assembled from the same
  primitives.

## Non-goals (v1)

- Multi-user / multi-tenant, RBAC, cloud deployment.
- Non-Anthropic drivers (OpenAI, Google, OpenRouter, MiniMax, self-hosted) —
  the provider catalog exists in the domain model, but only as data;
  see `backlog.md`.
- MicroVM / remote sandboxes (local process + optional container only).
- Billing/cost dashboards beyond raw token counts.
- Mobile layout.

## Success criteria for v1

From a fresh clone: `pnpm dev`, open the dashboard, spawn a coding agent from
the coding preset pointed at a sample repo, watch real Claude Code log lines
stream into the detail panel, see it complete, pause and restart it, hand its
memory to a second agent — without touching a terminal other than `pnpm dev`.
