# WU-06 · Spawn flow (NEW AGENT modal)

**Status detail:** needs-refinement (refine against prototype `defaultDraft()` / spawn modal markup) · **Depends on:** WU-05

## Goal

The full NEW AGENT experience: configure everything about an agent (or a
batch of up to 8) and launch it into the fleet.

## Requirements

- Modal per prototype markup: name (placeholder falls back to
  `<profile>-agent`), profile preset selector (switching profile resets tools
  + CLAUDE.md to the preset, with dirty-state confirm), task description,
  count stepper 1–8, region, provider → model (dependent select from
  catalogs; non-anthropic providers marked "not executable in v1" but
  selectable — they spawn sim-driven), scaffold + sandbox pickers with
  catalog descriptions.
- CLAUDE.md editor: monospace textarea prefilled from preset; import from
  file.
- Tool permission toggles from the 12-tool catalog.
- Memory source: fresh · clone from existing agent (picker) · import (paste/
  file).
- Trigger: ondemand · scheduled · continuous. Scheduled reveals interval
  (every N minutes/hours/days + start date/time) OR cron expression, with
  live "next run in …" estimate (server-computed via a
  `POST /schedule/estimate` endpoint added in this WU).
- Submit → `POST /agents`; batch spawns appear in the grid immediately
  (continuous ones start running via the orchestrator).
- Draft validation with inline errors (zod `SpawnDraft` shared with server).

## Out of scope

Editing existing agents beyond what WU-03 PATCH already allows (an "edit
config" reuse of this modal is a stretch goal — record in Decisions if done).

## Acceptance criteria

- [ ] Spawning the default coding draft yields an idle agent with preset
      tools + CLAUDE.md; wake runs it (sim).
- [ ] Count=3 produces `-01/-02/-03` suffixed agents.
- [ ] Scheduled spawn shows correct next-run estimate for both interval and
      cron modes (cases: `*/15 * * * *`, daily `0 9 * * *`, future start
      date).
- [ ] Continuous spawn is `active` within one WS frame of creation.
- [ ] Clone-memory spawn copies content + starts at version 1 on the new
      agent; import path validated.
- [ ] Invalid drafts (empty cron, count 0/9, no tools) blocked with inline
      errors; server rejects the same via zod (tested).

## Verification

`pnpm dev` walkthrough of each trigger/memory mode; `pnpm test` for draft
validation + estimate endpoint.

## Decisions

_(record deviations here during implementation)_
