# WU-15 · Agent configurator flow

**Status detail:** ready · **Depends on:** WU-14, WU-17 · **Supersedes:** WU-06

## Goal

Ship the agent configurator as a real, full-page flow wired to the WU-03 API:
the single place an agent is created and configured. Design source is
`design/configurator/extracted/template.html`; behavior source is its
`app.dc.js`.

This replaces the prototype's NEW AGENT modal (WU-06). There is exactly one
creation path.

## Routes

| Route | Behavior |
|-------|----------|
| `/agents/new` | blank draft, held **client-side**; `DEPLOY ▸` → `POST /api/agents` → redirect to the new agent's config |
| `/agents/:id/config` | edits an existing agent; changes → `PATCH /api/agents/:id` |

The client-side draft is why no `draft` status exists in the domain — nothing
is persisted until deploy. Draft state survives in-session navigation and
warns on unload if dirty.

## Requirements

### Layout

Per `template.html`: roster sidebar (from the WU-14 shell) + scrolling config
column + sticky render rail.

Header: breadcrumb `CONTROL PLANE / UNIT CONFIG / <serial>`, inline name field
(Chakra Petch 700 26px, transparent, uppercase), status pill, `DEPLOY ▸`.

### Sections

| # | Section | Binds to | Control |
|---|---------|----------|---------|
| 01 | DESIGNATION BRIEF | `task` | textarea, 2 rows, placeholder `OPERATIONAL SUMMARY…` |
| 02 | HARNESS CHASSIS | `harness.scaffold` | portrait cards, neutral-livery chassis sprite, code badge `H-01`… |
| 03 | MEMORY SUBSTRATE | `memoryType` | row cards, gem + label + description |
| 04 | MODEL PROVIDER | `provider` | portrait cards, provider-liveried sprite, index badge, model string |
| 05 | RUNTIME PARAMETERS | collapsible | temperature slider, directive textarea, tool grants |

Selection is expressed only by the card's inset border color — accent for
provider/memory (their own color), amber for chassis.

Section 05 holds: `temperature` slider (0–1 step 0.05, amber
`accent-color`, two-decimal readout); `claudeMd` textarea (6 rows,
placeholder `YOU ARE…`); tool grants as `■/□` chips over all 12 `TOOL_KEYS`.
Collapsed state defaults from the `showAdvancedByDefault` setting (WU-16).

Fields the configurator has no section for but the domain requires —
`profile`, `model`, `region`, `sandbox`, `trigger`/`schedule`, `count`,
`memorySource` — are specified during refinement. Recommended placement: a
section `06 DEPLOYMENT ENVELOPE` in the same visual language, so `/agents/new`
can produce a complete `SpawnDraft` without leaving the page. Record the
final layout in Decisions.

### Render rail

`UNIT RENDER` frame: corner brackets over a 26px grid, animated sprite at
`previewPixelScale × 16` px (setting, default 14 → 224px). Below it the spec
block: name, model string in amber, spec rows (02–05), chevron ladder,
checksum, tick cells (one per granted tool), dial cells (temperature).

Everything in the rail derives from live draft state — it is the honest
preview of what deploy will create.

### Wiring

- Existing agent: field change → optimistic local update → debounced `PATCH`
  → reconcile with the WS `agent-updated` frame. Failed patch reverts and
  surfaces the error envelope.
- `DEPLOY ▸` on an existing agent issues the `wake` action; on a draft it
  spawns. Button label and semantics must make that difference obvious —
  resolve in refinement, do not ship one button that silently does two
  things.
- Non-executable scaffold/provider → the 409 `SCAFFOLD_NOT_EXECUTABLE` /
  `PROVIDER_NOT_EXECUTABLE` from WU-04 renders inline on the card, not as a
  toast.
- Roster `×` delete → `DELETE /api/agents/:id`, with the active-agent
  confirmation that endpoint already requires.

## Out of scope

Dashboard (WU-05), settings (WU-16), memory bank (WU-08). Multi-select /
bulk configuration.

## Acceptance criteria

- [ ] `/agents/new` → configure → `DEPLOY ▸` creates an agent whose GET
      matches every configured field, and lands on its config route.
- [ ] Editing an existing agent round-trips through `PATCH` and reconciles
      with the WS frame without flicker; a rejected patch reverts.
- [ ] Sprite updates live as chassis / provider / substrate change; checksum,
      tick cells and dial cells stay consistent with the form.
- [ ] Deploying a `custom-loop` agent under `NAUARCH_SIM_ONLY=0` shows the
      409 inline on the chassis card.
- [ ] Navigating away from a dirty draft warns; navigating within the app
      preserves it.
- [ ] Uses only design-system tokens and primitives; no raw hex; sprites via
      the shared module.
- [ ] Tests: draft reducer, `SpawnDraft` construction from a complete draft,
      debounced-patch behavior, smoke render of every section.

## Verification

`pnpm dev`, create an agent end to end, then reconfigure it side by side with
`design/configurator/extracted/template.html` at 1440×900;
`pnpm test --filter web`.

## Decisions

_(record deviations here during implementation)_
