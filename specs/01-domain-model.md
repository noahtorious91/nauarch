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
| `memory` | `Memory` | see below |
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

Status colors (prototype): active `#4cd07d`, scheduled `#58b6e6`,
idle `#707782`, unhealthy `#f25a4e`, paused `#e6b53d`.

## Memory

```ts
{ content: string; version: number; sizeKb: number; updatedAt: timestamp }
```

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
`anthropic #d97757` (claude-opus-4.6, claude-sonnet-4.6, claude-haiku-4.6) ·
`openai #74aa9c` · `google #8ab4f8` · `openrouter #b08cf0` ·
`minimax #e6b53d` · `selfhosted #9aa0a8`. Model lists ship as data in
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
`assistants-api`.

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

## Spawn draft (NEW AGENT modal)

Fields and defaults exactly as prototype `defaultDraft()`: name (falls back to
`<profile>-agent`), profile, trigger (`ondemand`), task, count 1–8, region,
provider/model, scaffold (`claude-code`), sandbox, memorySource
(`fresh` | `clone:<agentId>` | `import`), schedule (interval `*/15m` default or
cron), claudeMd + tools from the profile preset. Spawning `count` agents
suffixes `-01…-0n`.
