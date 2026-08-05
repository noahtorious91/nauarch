# WU-12 · Vercel AI SDK driver — multi-provider execution

**Status detail:** needs-refinement (pin the AI SDK major + provider package
versions at session start — the API surface moves) · **Depends on:** WU-04,
WU-11

## Goal

The `custom-loop` scaffold becomes the second real runner: **one**
`AgentRunner` built on the Vercel AI SDK executes agents across providers
(anthropic, openai, google, openrouter — ollama/selfhosted follow in WU-13)
through a single plan-act-reflect loop. This supersedes the backlog's
one-driver-per-provider idea: providers are AI SDK model factories, not
drivers. The provider catalog stops being decorative.

## Requirements

- `runners/ai-sdk.ts` implementing `AgentRunner` (`kind: 'ai-sdk'`),
  registered for scaffold `custom-loop` in the WU-04 registry (coexists with
  sim and claude-sdk).
- **Provider registry**: `ProviderKey` → AI SDK model factory —
  `@ai-sdk/anthropic`, `@ai-sdk/openai`, `@ai-sdk/google`,
  `@openrouter/ai-sdk-provider`; `@ai-sdk/openai-compatible` for minimax
  (and, in WU-13, ollama/selfhosted). Keys come from `ctx.credentials`
  (WU-11); a missing key fails the run with the `auth` taxonomy error naming
  the provider.
- **The loop**: system prompt = agent `claudeMd` + current memory content;
  user prompt = task. Agentic multi-step tool calling via the SDK
  (`streamText` with a step limit / stop condition). Steps stream as
  `RunnerEvent`s: tool calls/results → concise prototype-style log lines,
  per-step usage → metrics (tokensK, latencyMs), step count vs cap →
  progress heuristic (document the formula).
- **Tools**: map `ToolKey` → workspace-scoped AI SDK tool definitions:
  `bash` (sandboxed exec), `file_edit` (read/write inside the workspace),
  `code_search` (grep), `git` (exec git), `python` (exec), `http` (fetch),
  `web_search` (provider-native where available, else fetch-based —
  document per provider); `sql`/`kb`/`email`/`slack` no-op in v1 (parity
  with WU-09). Tools disabled on the agent are never exposed to the model.
- **Lifecycle**: `stop`/`kill` → AbortSignal; `pause`/`resume` → hold
  between loop steps (no OS signals needed — record as an advantage over
  WU-09's SIGSTOP approach).
- **Memory**: end-of-run distillation step (the model writes a MEMORY delta)
  → `memory-checkpoint` event; share the contract/helper with WU-09's
  MEMORY.md convention (refine into one place).
- **Safety rails**: same per-run token budget + wall-clock timeout config as
  WU-09; hard step cap → `loop-guard` taxonomy error.
- **Catalog updates** (`packages/shared`): `EXECUTABLE_SCAFFOLDS` +=
  `custom-loop`; `EXECUTABLE_PROVIDERS` += `openai`, `google`, `openrouter`
  (minimax only if testable — decide at refinement); refresh model id lists
  per provider.
- **Tests without tokens**: drive the loop deterministically with the AI
  SDK's mock-model test utilities in the default suite; real-provider
  integration gated behind `NAUARCH_E2E=1`.

## Out of scope

`assistants-api` scaffold, token-level streaming into logs (step-level is
enough), per-provider cost accounting (backlog), Ollama (WU-13).

## Acceptance criteria

- [ ] With an OpenAI key in the WU-11 store: spawn provider `openai` ×
      scaffold `custom-loop`, wake → real step logs stream, tokens accrue,
      run completes. Repeat with anthropic via the AI SDK path.
- [ ] Provider without a stored key → `unhealthy` with an `auth` error
      naming the provider.
- [ ] Disabled tools never appear in the model's tool list (mock-model test).
- [ ] pause/resume/stop/kill verified against the mock model; the step cap
      trips the `loop-guard` taxonomy error.
- [ ] WU-04 sim suite and WU-09 suite stay green — the registry now holds
      three drivers with no interface drift.

## Verification

`pnpm test --filter server`; `NAUARCH_E2E=1` targeted run with real keys.

## Decisions

_(record deviations here during implementation)_
