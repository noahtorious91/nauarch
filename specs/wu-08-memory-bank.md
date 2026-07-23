# WU-08 · Memory bank

**Status detail:** needs-refinement (refine against the prototype's MEMORY BANK view markup) · **Depends on:** WU-05

## Goal

Memory becomes a managed asset with a dedicated view: inspect, edit, version,
export, import, clear, and hand off between agents.

## Requirements

- **MEMORY BANK view** (header toggle): table/grid of all agents' memories —
  agent, size, version, updated-ago, content preview; sort by
  recency/size; empty-memory agents dimmed.
- Memory detail: full content (markdown-ish plain text), version history
  from `memory_versions` (WU-02) with view/diff of prior versions and
  restore-to-version (restore = new version).
- Operations wired to WU-03 endpoints, each with confirm + feed event:
  - Export: download `<agent-name>-memory-v<N>.md`.
  - Import: paste or file → replace (version++).
  - Clear: empty (version++).
  - **Handoff**: pick target agent → source cleared, target replaced, both
    logs + feed record it (per domain model). UI per prototype's handoff
    dialog.
- Runner integration check: sim (and later SDK) memory checkpoints appear in
  the bank live via WS.

## Out of scope

Semantic/vector memory, cross-agent shared memory pools (backlog), memory
size quotas.

## Acceptance criteria

- [ ] Bank lists seeded + live agents; checkpoint during an active sim run
      updates size/version/updated-ago live.
- [ ] Full lifecycle test: import → checkpoint → export → clear → restore
      from history, versions monotonic throughout.
- [ ] Handoff via UI matches domain-model semantics (integration test +
      manual).
- [ ] History diff renders and restore creates a new version equal to the
      restored content.

## Verification

`pnpm dev` walkthrough of the lifecycle; `pnpm test` for endpoints/store.

## Decisions

_(record deviations here during implementation)_
