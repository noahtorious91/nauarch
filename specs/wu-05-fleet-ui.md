# WU-05 · Fleet dashboard UI

**Status detail:** needs-refinement (refine against `prototype/extracted/template.html` at session start) · **Depends on:** WU-04

## Goal

Port the prototype's FLEETCTL dashboard to real React components wired to the
WU-03 API + WS. After this WU, the product *looks and feels* like the
prototype but everything on screen is real data.

## Requirements

- Layout per prototype: 54px header · 236px left rail · fluid main ·
  384px right detail panel; colors/typography exactly per
  `template.html` (IBM Plex Mono, `#0c0d0f` bg, status colors from
  `01-domain-model.md`).
- **Header**: wordmark, agent search (debounced, drives `q` filter),
  FLEET / MEMORY BANK toggle (memory view lands in WU-08 — stub tab),
  NEW AGENT button (modal lands in WU-06 — disabled tooltip until then),
  LIVE indicator (WS connection state: live green pulse / reconnecting
  amber / offline red), clock.
- **Left rail**: health bar segments by status share; status filter rows with
  counts; profile filter chips; LAST 24H stats from `/fleet/summary`.
- **Fleet grid**: agent cards per prototype (name, id, profile, provider dot
  + model, region, harness badges, status-specific body: active = task +
  progress + elapsed + mini log; scheduled = next-run countdown; idle =
  idle-for; unhealthy = error; paused), card click focuses agent.
- **Detail panel**: focused agent — full identity/config, metrics row, live
  log (auto-scroll, `subscribe-logs`), per-agent action buttons.
- **Selection + bulk actions**: card checkboxes, select-all-visible, bulk
  wake/pause/restart/stop/kill via bulk endpoint.
- **Live feed**: bottom-of-rail or per-prototype placement, latest fleet
  events, newest first.
- State: a small client store (zustand or equivalent) fed by WS frames with
  REST hydration on load/reconnect; no polling.

## Out of scope

Spawn modal (WU-06), memory bank view (WU-08), auth.

## Acceptance criteria

- [ ] Parity checklist (build during refinement): side-by-side with the
      prototype in a browser, each region matches visually and behaviorally
      against seeded + simulated agents.
- [ ] Filters/search compose and match counts; empty states styled.
- [ ] Kill WS → indicator degrades, auto-reconnect re-hydrates without stale
      cards.
- [ ] Actions from card, detail panel, and bulk bar all round-trip and
      reflect within one frame of the WS push.
- [ ] Component tests for store reducers + at least smoke render tests.

## Verification

`pnpm dev`, seed + spawn sim agents, run the parity checklist; `pnpm test --filter web`.

## Decisions

_(record deviations here during implementation)_
