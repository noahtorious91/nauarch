# WU-13 · Ollama — local models, keyless

**Status detail:** needs-refinement · **Depends on:** WU-06, WU-12

## Goal

A locally running Ollama instance is a first-class provider: its installed
models are discovered and offered in the spawn modal, and agents execute
through the WU-12 AI SDK driver with **no API key** — a fully local,
offline-capable path.

## Requirements

- **Catalog**: new `ProviderKey` `ollama` (label/color at refinement; keep
  `selfhosted` for generic OpenAI-compatible endpoints such as vLLM).
  Executable via the WU-12 driver. Its static model list stays empty —
  models are discovered, not shipped.
- **Config** (WU-10 config module): `NAUARCH_OLLAMA_URL`, default
  `http://localhost:11434`. This is non-secret connection config — it does
  NOT go in the WU-11 keychain.
- **Discovery**: server queries `GET <base>/api/tags`;
  `GET /api/providers/ollama/models` returns installed models +
  reachability. Unreachable is a clean status, not an error.
- **Spawn modal** (WU-06 surface): when provider = ollama, the model select
  is populated from discovery, with a refresh affordance and an
  unreachable hint.
- **Driver wiring**: WU-12 provider registry maps ollama →
  `@ai-sdk/openai-compatible` against `<base>/v1` (or the community ollama
  provider — decide at refinement on tool-calling quality). The credentials
  resolver reports "not required" for ollama.
- **Capability degradation**: local models vary in tool-calling support —
  detect (or configure) and degrade to a plain reason-then-answer loop when
  tools are unsupported; unknown model name → clear taxonomy error
  (`upstream`/`model-not-found`, decide at refinement).
- **Docs**: README — install Ollama, `ollama pull` a small model, spawn an
  offline agent end-to-end.

## Out of scope

Remote/multi-node Ollama fleets, GPU placement, model pulling from the UI,
vLLM-specific work beyond what `selfhosted` + openai-compatible already
gives.

## Acceptance criteria

- [ ] With Ollama running locally and any small model pulled: discovery
      lists it, the spawn modal offers it, and an agent completes a run
      with zero credentials configured (works with networking limited to
      localhost).
- [ ] Ollama down → provider shows unreachable in the UI; a wake attempt
      fails with an `upstream` taxonomy error, not a crash.
- [ ] Discovery + driver behavior covered in the default suite against a
      stubbed `/api/tags` + mock openai-compatible server (CI needs no
      Ollama install).

## Verification

`pnpm test --filter server --filter web` plus the manual local run above.

## Decisions

_(record deviations here during implementation)_
