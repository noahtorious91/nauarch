# 01 · Domain model

Derived from `prototype/extracted/app.dc.js` (behavior) and
`template.html` (presentation). This is the vocabulary every WU builds on.
Types live in `packages/shared` as TypeScript + zod schemas (WU-02).

## Agent

| Field | Type | Notes |
|-------|------|-------|
| `id` | `string` | `AGT-<n>`, monotonically increasing (prototype starts at 1042) |
| `name` | `string` | e.g. `code-reviewer-03` |
| `profile` | `'coding' \| 'research' \| 'support'` | called `type` in the prototype |
| `provider` | `ProviderKey` | `anthropic` only is *executable* in v1 |
| `model` | `string` | from the provider's model list |
| `region` | `string` | informational in v1 (`us-east-1`, `us-west-2`, `eu-west-1`, `ap-south-1`) |
| `status` | `AgentStatus` | see state machine |
| `harness` | `{ scaffold: ScaffoldKey; sandbox: SandboxKey }` | |
| `trigger` | `'ondemand' \| 'scheduled' \| 'continuous'` | from spawn draft |
| `schedule` | `ScheduleSpec \| null` | when trigger = scheduled |
| `task` | `string \| null` | current/last task description |
| `progress` | `number` | 0–100, only meaningful while active |
| `elapsedSec` | `number` | current run duration |
| `nextRunSec` | `number \| null` | countdown when scheduled |
| `idleForSec` | `number \| null` | time since last activity when idle |
| `error` | `string \| null` | set when unhealthy |
| `claudeMd` | `string` | agent instructions (markdown) |
| `tools` | `Record<ToolKey, boolean>` | permission map |
| `temperature` | `number` | 0–1, default 0.5 (WU-17) |
| `memoryType` | `MemoryTypeKey` | memory *substrate* — see below (WU-17) |
| `memory` | `Memory` | memory *contents* — see below |
| `metrics` | `AgentMetrics` | see below |
| `createdAt` / `updatedAt` | timestamps | product addition (prototype had none) |

## AgentStatus state machine

States: `active` · `scheduled` · `idle` · `unhealthy` · `paused`.

Transitions (operator actions in **bold**, system transitions plain):

| From | To | Cause |
|------|----|-------|
| idle / scheduled / paused | active | **wake**, schedule fires, (continuous trigger: immediately on spawn) |
| active | idle | run completes (or **stop**) |
| active | active | run completes and runner starts next task (continuous) |
| active | unhealthy | runner error (rate limit, timeout, OOM, crash…) |
| any | paused | **pause** |
| unhealthy / any | active | **restart** (clears `error`, resets progress/elapsed) |
| active | idle | **stop** (graceful) |
| any | unhealthy(`terminated by operator`) | **kill** (forced) |
| idle | scheduled | agent has a schedule and is re-armed |

Status colors: active `#2fd8a4`, scheduled `#4c8df6`, idle `#6f6f6b`,
unhealthy `#ff3b30`, paused `#9b7cf6` — see
[02-design-system.md §3](02-design-system.md) for provenance. (These replace
the fleet prototype's green-accent palette.)

## Memory

```ts
{ content: string; version: number; sizeKb: number; updatedAt: timestamp }
```

`Memory` is the **contents**. `Agent.memoryType` is the orthogonal
**substrate** (`stateless | session | vector | episodic | graph`) — how an
agent recalls, not what it currently holds. A `vector` agent still has
versioned memory content. Substrate catalog (codes, gem shapes, colors) lives
in [03-unit-identity.md §5](03-unit-identity.md); it drives the sprite core
gem. Added in WU-17.

- Written by runners as **checkpoints** during active runs (version++).
- Operations: export (download), import (replace content, version++),
  clear (empty, version++), **handoff** (move content to another agent:
  source is cleared, target receives content; both version++; both events
  logged to both agents' logs and the fleet feed).

## ScheduleSpec

```ts
{ mode: 'interval'; every: number; unit: 'minutes' | 'hours' | 'days';
  startDate?: string; startTime?: string }
| { mode: 'cron'; expr: string }   // 5-field cron
```

Server computes `nextRunSec`; scheduled→active firing is the scheduler's job
(WU-07) and must survive server restarts.

## Catalogs

**Providers** (`ProviderKey`) and display colors:
`anthropic #f5b301` (claude-opus-4.6, claude-sonnet-4.6, claude-haiku-4.6) ·
`openai #2fd8a4` · `google #4c8df6` · `openrouter #9b7cf6` ·
`minimax #ff6a1a` · `selfhosted #c9c9c4`. Each provider's color is the accent
of its four-tone sprite **livery** — the full palettes are in
[03-unit-identity.md §3](03-unit-identity.md), and a provider has exactly one
identity across sprite, card and dot. Model lists ship as data in
`packages/shared`; only `anthropic` is executable in v1 (model ids will be
updated to current Claude models in WU-09). Executability is catalog data
(`EXECUTABLE_PROVIDERS` / `EXECUTABLE_SCAFFOLDS`), not code: WU-12 extends it
to openai/google/openrouter via the Vercel AI SDK driver, and WU-13 adds an
`ollama` provider key whose models are discovered at runtime rather than
shipped. Provider **credentials are never part of the domain model or the
DB** — they live in the WU-11 secrets store (macOS Keychain); non-secret
connection settings (e.g. the Ollama base URL) are server config.

**Scaffolds** (`ScaffoldKey`): `claude-code` (Claude Code — agentic coding
scaffold, the only executable one in v1) · `custom-loop` · `cursor-agent` ·
`assistants-api`. Each maps to a sprite **chassis** and a display code
(`H-01`…`H-04`); see [03-unit-identity.md §4](03-unit-identity.md).

**Memory substrates** (`MemoryTypeKey`, 5): `stateless` · `session` ·
`vector` · `episodic` · `graph`. Catalog data (code, label, description, gem
shape, gem color) in [03-unit-identity.md §5](03-unit-identity.md).

**Sandboxes** (`SandboxKey`): `local-shell` (host process — v1 default) ·
`container` (Docker) · `microvm` (backlog).

**Tools** (`ToolKey`, 12): `bash`, `file_edit`, `code_search`, `git`,
`python`, `web_search`, `browser`, `http`, `sql`, `kb`, `email`, `slack`.

**Profile presets** (tools + CLAUDE.md template, verbatim in
`app.dc.js: profileTools()/claudeTemplate()`):

| Profile | Default tools |
|---------|---------------|
| coding | bash, file_edit, code_search, git, python |
| research | web_search, browser, http, python |
| support | kb, email, slack, sql |

## AgentMetrics

`tasksDone`, `errRatePct`, `tokensK` (cumulative), `latencyMs` (rolling),
`cpuPct`, `uptimeHours`. In the real product these come from runner telemetry
and event rollups, not randomness.

## Events & logs

```ts
LogEntry   { agentId, t: timestamp, lvl: 'info' | 'ok' | 'warn' | 'err', msg }
FleetEvent { t, agentId, agentName, kind: 'status' | 'action' | 'schedule'
             | 'memory' | 'error' | 'complete', msg, lvl }
```

- Per-agent log: ring buffer view (UI shows last ~40) backed by persistent
  storage.
- Fleet feed: latest 60 events, newest first.
- Both stream over the WS event channel (WU-03) as they occur.

## Spawn draft (agent configurator)

Fields and defaults as prototype `defaultDraft()`: name (falls back to
`<profile>-agent`), profile, trigger (`ondemand`), task, count 1–8, region,
provider/model, scaffold (`claude-code`), sandbox, memorySource
(`fresh` | `clone:<agentId>` | `import`), schedule (interval `*/15m` default or
cron), claudeMd + tools from the profile preset. Spawning `count` agents
suffixes `-01…-0n`. WU-17 adds `temperature` (default 0.5) and `memoryType`
(default `stateless`).

The draft is authored in the full-page **agent configurator**
([wu-15](wu-15-configurator.md)), which supersedes the prototype's NEW AGENT
modal. `/agents/new` holds the draft client-side until `DEPLOY ▸`, so a
being-configured agent needs no `draft` status in this model.

## Identity

Beyond `id`, an agent has a derived **serial** and **checksum** encoding its
configuration (`001-H01-ANT-M02.T050.00A`) and a procedurally generated
sprite. Neither is stored. See [03-unit-identity.md](03-unit-identity.md).
