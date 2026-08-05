# Roadmap

One unit of work (WU) ≈ one focused session. Statuses: `todo` · `in-progress` ·
`done`. Pick the topmost `todo` whose dependencies are `done` (see
`CLAUDE.md` for the full session workflow).

| WU | Spec | Deliverable | Depends on | Detail level | Status |
|----|------|-------------|------------|--------------|--------|
| 01 | [wu-01-scaffold](specs/wu-01-scaffold.md) | Monorepo scaffold: pnpm workspaces, web + server + shared, tooling, `pnpm dev` | — | ready | done |
| 02 | [wu-02-persistence](specs/wu-02-persistence.md) | Domain types + zod in `shared`, Drizzle/SQLite schema, repositories, seed | 01 | ready | done |
| 03 | [wu-03-api](specs/wu-03-api.md) | REST API (agents, actions, memory, handoff) + WS event stream | 02 | ready | in-progress |
| 04 | [wu-04-runner-sim](specs/wu-04-runner-sim.md) | `AgentRunner` interface, orchestrator, simulated driver | 03 | ready | todo |
| 05 | [wu-05-fleet-ui](specs/wu-05-fleet-ui.md) | FLEETCTL dashboard: header, rail, fleet grid, detail panel, feed, actions | 04 | needs-refinement | todo |
| 06 | [wu-06-spawn](specs/wu-06-spawn.md) | NEW AGENT modal: presets, tools, CLAUDE.md editor, schedule, count | 05 | needs-refinement | todo |
| 07 | [wu-07-scheduler](specs/wu-07-scheduler.md) | Server-side interval + cron scheduling, persistence-safe firing | 04 | needs-refinement | todo |
| 08 | [wu-08-memory-bank](specs/wu-08-memory-bank.md) | Memory versioning, bank view UI, export/import/clear, handoff | 05 | needs-refinement | todo |
| 09 | [wu-09-claude-sdk-driver](specs/wu-09-claude-sdk-driver.md) | **First real runner**: Claude Agent SDK driver (headless Claude Code) | 04, 07 | needs-refinement | todo |
| 10 | [wu-10-hardening](specs/wu-10-hardening.md) | Token auth, config, error taxonomy, metrics rollups, quickstart docs | 05–09 | needs-refinement | todo |
| 11 | [wu-11-secrets-keychain](specs/wu-11-secrets-keychain.md) | `SecretsStore`: macOS Keychain backend, env fallback, write-only credential API | 03 | needs-refinement | todo |
| 12 | [wu-12-ai-sdk-driver](specs/wu-12-ai-sdk-driver.md) | Vercel AI SDK driver: `custom-loop` scaffold executes across providers | 04, 11 | needs-refinement | todo |
| 13 | [wu-13-ollama](specs/wu-13-ollama.md) | Ollama provider: model discovery, keyless local execution, base-URL config | 06, 12 | needs-refinement | todo |

WUs 01–10 are v1; 11–13 are the v1.1 multi-provider tier. Post-v1 ideas live
in [specs/backlog.md](specs/backlog.md).

## Sequencing rationale

Control plane first (01–04) so every later piece lands on real infrastructure.
UI (05–06) is built against the simulated driver so every screen is fully
exercisable before any real agent exists. The Claude Agent SDK driver (09)
then plugs into a proven pipeline — the moment it works, the whole product
works for real.

The v1.1 tier (11–13) generalizes execution without touching the v1 shape:
secrets first (11) so no multi-provider key is ever stored in plaintext, then
a single Vercel AI SDK driver (12) rather than one bespoke driver per
provider, then Ollama (13) as the first keyless local provider proving the
whole abstraction. Two seams in the v1 WUs keep this cheap: WU-04's
`CredentialsResolver` (drivers never read `process.env`) and its
scaffold→driver registry driven by catalog capability data.
