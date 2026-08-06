# Roadmap

One unit of work (WU) ≈ one focused session. Statuses: `todo` · `in-progress` ·
`done` · `superseded`. Pick the topmost `todo` whose dependencies are `done`
(see `CLAUDE.md` for the full session workflow).

**WU numbers are stable ids, not an order.** Numbers were assigned when each
unit was written; the table is sequenced top to bottom. Read down, not up.

| WU | Spec | Deliverable | Depends on | Detail level | Status |
|----|------|-------------|------------|--------------|--------|
| 01 | [wu-01-scaffold](specs/wu-01-scaffold.md) | Monorepo scaffold: pnpm workspaces, web + server + shared, tooling, `pnpm dev` | — | ready | done |
| 02 | [wu-02-persistence](specs/wu-02-persistence.md) | Domain types + zod in `shared`, Drizzle/SQLite schema, repositories, seed | 01 | ready | done |
| 03 | [wu-03-api](specs/wu-03-api.md) | REST API (agents, actions, memory, handoff) + WS event stream | 02 | ready | done |
| 04 | [wu-04-runner-sim](specs/wu-04-runner-sim.md) | `AgentRunner` interface, orchestrator, simulated driver | 03 | ready | done |
| 17 | [wu-17-domain-extension](specs/wu-17-domain-extension.md) | `memoryType` + `temperature`: catalogs, migration, API, seed | 04 | ready | in-progress |
| 14 | [wu-14-design-system](specs/wu-14-design-system.md) | `@nauarch/ui`: tokens, fonts, primitives, sprites, app shell, `/design`, hex lint | 04 | ready | todo |
| 15 | [wu-15-configurator](specs/wu-15-configurator.md) | Agent configurator flow: `/agents/new` + `/agents/:id/config` | 14, 17 | ready | todo |
| 05 | [wu-05-fleet-ui](specs/wu-05-fleet-ui.md) | Fleet dashboard: rail, grid, detail rail, feed, bulk actions | 14 | needs-refinement | todo |
| 16 | [wu-16-settings](specs/wu-16-settings.md) | Settings: runtime, credentials, connections, display, about | 14 | needs-refinement | todo |
| 07 | [wu-07-scheduler](specs/wu-07-scheduler.md) | Server-side interval + cron scheduling, persistence-safe firing | 04 | needs-refinement | todo |
| 08 | [wu-08-memory-bank](specs/wu-08-memory-bank.md) | Memory versioning, bank view UI, export/import/clear, handoff | 14 | needs-refinement | todo |
| 09 | [wu-09-claude-sdk-driver](specs/wu-09-claude-sdk-driver.md) | **First real runner**: Claude Agent SDK driver (headless Claude Code) | 04, 07 | needs-refinement | todo |
| 10 | [wu-10-hardening](specs/wu-10-hardening.md) | Token auth, config, error taxonomy, metrics rollups, quickstart docs | 05, 07–09, 14–16 | needs-refinement | todo |
| 11 | [wu-11-secrets-keychain](specs/wu-11-secrets-keychain.md) | `SecretsStore`: macOS Keychain backend, env fallback, write-only credential API | 03 | needs-refinement | todo |
| 12 | [wu-12-ai-sdk-driver](specs/wu-12-ai-sdk-driver.md) | Vercel AI SDK driver: `custom-loop` scaffold executes across providers | 04, 11 | needs-refinement | todo |
| 13 | [wu-13-ollama](specs/wu-13-ollama.md) | Ollama provider: model discovery, keyless local execution, base-URL config | 12, 15 | needs-refinement | todo |
| 06 | [wu-06-spawn](specs/wu-06-spawn.md) | ~~NEW AGENT modal~~ — requirements absorbed by WU-15 | — | — | superseded |

WUs 01–10 and 14–17 are v1; 11–13 are the v1.1 multi-provider tier. Post-v1
ideas live in [specs/backlog.md](specs/backlog.md).

## Sequencing rationale

Control plane first (01–04) so every later piece lands on real infrastructure.

Then the design tier. The agent configurator (`design/configurator/`)
replaced the fleet prototype as the product's visual language, and it landed
before any UI was built — so its specs
([02-design-system](specs/02-design-system.md),
[03-unit-identity](specs/03-unit-identity.md)) come first and every surface is
assembled from them. WU-17 runs ahead of the UI so the configurator's two new
axes (`memoryType`, `temperature`) exist as real fields before a screen binds
to them. WU-14 builds the system and the shell; WU-15 ships the configurator
itself; WU-05 and WU-16 then reuse the same primitives. The order is the
point: building a surface before the system means reskinning it afterwards.

UI is built against the simulated driver, so every screen is fully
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
