# WU-05 · Fleet dashboard UI

**Status detail:** needs-refinement (refine against
`prototype/extracted/template.html` for *behavior* and
`specs/02-design-system.md` for *appearance* at session start) ·
**Depends on:** WU-14

## Goal

The fleet dashboard: every agent at a glance, live, with actions. Behavior and
information architecture come from the prototype's FLEETCTL dashboard; the
appearance comes entirely from the design system, not from the prototype.

Read that split carefully — the prototype is the authority for *what a card
shows and how filters compose*, and for nothing about how it looks.

## Requirements

- Layout: the WU-14 shell (header + roster sidebar) with the dashboard in the
  main column and a detail rail. The prototype's 236/384px rail geometry is
  superseded by the configurator's 296px sidebar + `min(330px,34%)` rail.
- **Header** (shell): search (debounced, drives the `q` filter), FLEET /
  MEMORY BANK toggle (bank lands in WU-08 — stub tab), `+ PROVISION UNIT` →
  `/agents/new`, LIVE indicator (live / reconnecting / offline), clock.
- **Rail summary**: health bar segmented by status share, status filter rows
  with counts, profile filter chips, LAST 24H stats from `/fleet/summary`.
- **Fleet grid**: one chamfered card per agent — sprite thumb (≤52px, not
  animated), name, serial, status pill, provider + model, region, chassis and
  substrate codes, and a status-specific body: `active` = task + progress +
  elapsed + mini log; `scheduled` = next-run countdown; `idle` = idle-for;
  `unhealthy` = error; `paused` = held state. Card click focuses the agent;
  the card is the entry point to `/agents/:id/config`.
- **Detail rail**: focused agent — animated sprite in a corner-bracket frame,
  spec rows, metrics, live log (auto-scroll, `subscribe-logs`), action
  buttons.
- **Selection + bulk actions**: card checkboxes, select-all-visible, bulk
  wake/pause/restart/stop/kill via the bulk endpoint, with the per-id partial
  results that endpoint returns rendered honestly (not collapsed to
  success/fail).
- **Live feed**: latest fleet events, newest first, level-colored.
- State comes from the WU-14 store — no fetching in components, no polling.

## Out of scope

Configurator (WU-15), memory bank (WU-08), settings (WU-16), auth.

## Acceptance criteria

- [ ] Behavioral parity checklist against the prototype (build during
      refinement): every region matches *behaviorally* against seeded +
      simulated agents. Visual parity is against
      [02-design-system.md](02-design-system.md), **not** the prototype.
- [ ] Filters and search compose; counts match; empty states styled.
- [ ] Kill the WS → indicator degrades, auto-reconnect re-hydrates with no
      stale cards.
- [ ] Actions from card, detail rail and bulk bar all round-trip and reflect
      within one frame of the WS push; bulk partial failures are visible
      per-agent.
- [ ] A 30-agent grid holds 60fps while several agents stream progress;
      sprite render cost recorded in Decisions. If DOM sprites do not hold up,
      apply the raster fallback in [03 §7](03-unit-identity.md).
- [ ] Two scaffolds share the SCOUT silhouette (`cursor-agent`,
      `assistants-api` — see [03 §4](03-unit-identity.md)); confirm the grid
      stays readable, or escalate the fourth chassis out of the backlog.
- [ ] `paused` `#9b7cf6` and the openrouter livery are distinguishable on one
      card — this is the extrapolation flagged in
      [02 §3](02-design-system.md).
- [ ] Uses only design-system tokens and primitives; no raw hex; sprites via
      the shared module.
- [ ] Tests: store reducers, filter composition, smoke render of every card
      status.

## Verification

`pnpm dev`, seed + spawn sim agents at `NAUARCH_SIM_SPEED=5`, run the parity
checklist; `pnpm test --filter web`.

## Decisions

_(record deviations here during implementation)_
