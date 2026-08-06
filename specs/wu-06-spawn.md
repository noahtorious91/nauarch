# WU-06 · Spawn flow (NEW AGENT modal) — SUPERSEDED

**Status detail:** superseded by [WU-15 · Agent configurator
flow](wu-15-configurator.md)

The modal is not being built. The agent configurator
(`design/configurator/`) is a full-page surface covering the same ground, and
two creation paths would mean two things to keep in sync. `/agents/new` is the
one way an agent is created.

This file is kept, rather than deleted, because its requirements are still
live — they moved rather than disappeared. **WU-15 must absorb every item
below**; its refinement session should work through this list.

## Requirements inherited by WU-15

- Name placeholder falls back to `<profile>-agent`.
- **Profile preset selector** — switching profile resets tools + CLAUDE.md to
  the preset, behind a dirty-state confirm.
- Count stepper 1–8; `-01…-0n` suffixes.
- Region picker.
- Provider → model dependent select from `/api/catalogs`. Non-executable
  providers stay selectable and are marked as such — they spawn sim-driven.
  (WU-04 turned this into real catalog data: `EXECUTABLE_PROVIDERS` /
  `EXECUTABLE_SCAFFOLDS`, surfaced as inline 409s. See
  [wu-15](wu-15-configurator.md).)
- Sandbox picker with catalog descriptions.
- CLAUDE.md editor prefilled from preset, with import-from-file.
- Tool permission toggles across all 12 tools.
- **Memory source**: fresh · clone from an existing agent (picker) · import
  (paste / file). Distinct from `memoryType` (WU-17) — source is *what
  content it starts with*, substrate is *how it recalls*.
- **Trigger**: ondemand · scheduled · continuous. Scheduled reveals interval
  (every N minutes/hours/days + start date/time) or a cron expression, with a
  live "next run in …" estimate.
- **`POST /api/schedule/estimate`** — server-computed next-run estimate, since
  the client must not reimplement `estimateNextRunSec`. This endpoint was
  scoped here and is now WU-15's to add.
- Draft validation with inline errors, using the shared zod `SpawnDraft`.

## Acceptance criteria inherited by WU-15

- [ ] Default coding draft yields an idle agent with preset tools + CLAUDE.md;
      wake runs it (sim).
- [ ] Count=3 produces `-01/-02/-03`.
- [ ] Scheduled spawn shows a correct next-run estimate for interval and cron
      (`*/15 * * * *`, `0 9 * * *`, future start date).
- [ ] Continuous spawn is `active` within one WS frame of creation.
- [ ] Clone-memory spawn copies content and starts at version 1; import path
      validated.
- [ ] Invalid drafts (empty cron, count 0/9) blocked inline; server rejects
      the same via zod.
