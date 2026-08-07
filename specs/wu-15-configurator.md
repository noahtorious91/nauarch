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

- [x] `/agents/new` → configure → `DEPLOY ▸` creates an agent whose GET
      matches every configured field, and lands on its config route.
- [x] Editing an existing agent round-trips through `PATCH` and reconciles
      with the WS frame without flicker; a rejected patch reverts.
- [x] Sprite updates live as chassis / provider / substrate change; checksum,
      tick cells and dial cells stay consistent with the form.
- [x] Waking an agent whose scaffold has no runner under `NAUARCH_SIM_ONLY=0`
      shows the 409 inline on the chassis card. (Was written as "deploying a
      `custom-loop` agent"; see Decision 9 — `custom-loop` simulates.)
- [x] Navigating away from a dirty draft warns; navigating within the app
      preserves it.
- [x] Uses only design-system tokens and primitives; no raw hex; sprites via
      the shared module.
- [x] Tests: draft reducer, `SpawnDraft` construction from a complete draft,
      debounced-patch behavior, smoke render of every section.

## Verification

`pnpm dev`, create an agent end to end, then reconfigure it side by side with
`design/configurator/extracted/template.html` at 1440×900;
`pnpm test --filter web`.

## Decisions

1. **`PATCH /api/agents/:id` carries the whole configuration.** Sections 01,
   02 and 04 bind to `task`, `harness.scaffold` and `provider`, none of which
   the WU-03 patch accepted — "editing an existing agent round-trips through
   PATCH" was unimplementable as specified. The patchable set is now
   `AgentConfigPatchSchema` in `packages/shared`: name, task, profile,
   provider, model, region, harness, trigger, schedule, claudeMd, tools,
   temperature, memoryType — everything an operator configures, nothing the
   runtime owns (status, progress, error, metrics, memory contents). The
   wu-03 endpoint table is updated in the same commit. A patch applies to the
   *next* run; a run already in flight keeps the configuration it started
   with, because the orchestrator holds its own snapshot.

2. **Trigger changes re-arm, in the service layer, for now.** `updateConfig`
   derives one consequence from a `trigger`/`schedule` patch: an `idle` or
   `scheduled` agent moves between those two states and gets its `nextRunSec`
   recomputed — exactly what `spawnAgents` already does at creation. `active`,
   `paused` and `unhealthy` agents are left where the operator or a failure
   put them. Without this, an agent could read "SCHEDULED · EVERY 2 HOURS" in
   the envelope while sitting idle forever with no countdown, and the render
   rail's whole claim is that it does not lie. WU-07 may move this into the
   scheduler; the arming *rule* is what matters and it is now in one place.

3. **Section 06 `DEPLOYMENT ENVELOPE`** — the placement this spec recommended,
   adopted as written. It holds profile, model, region, sandbox and trigger
   (plus the schedule editor when the trigger is `scheduled`) on both routes;
   `count` and memory source appear only on `/agents/new`, where they mean
   anything. The render rail gains a matching `06 DEPLOYMENT` spec row
   (`ON-DEMAND · ×1`, `EVERY 2 HOURS · ×3`) for the same reason the other
   rows exist — deploy count and trigger change what DEPLOY creates.

4. **`DEPLOY ▸` on a draft, `WAKE ▸` on a deployed unit.** One button that
   silently did two things was explicitly ruled out, so the label names the
   act: a draft is created (`POST /api/agents`), a unit is woken (`wake`
   action), and the button disables with a reason when the state machine
   refuses the transition. `WAKE ▸` flushes any pending patch first, so it
   always starts the configuration on screen.

5. **A draft's status pill reads `STAGED` in muted, not a `StatusPill`.**
   Nothing is persisted until deploy, so the domain has no `draft` status to
   render, and the configurator's amber `STAGED` is unavailable to us — amber
   is never a status (02-design-system §3).

6. **A draft borrows unit `000`.** Serial and checksum are pure functions of
   configuration, so they exist before an id does; `AGT-0` yields
   `000-H01-ANT-M00.T050.01F` and the breadcrumb reads
   `CONTROL PLANE / PROVISION UNIT / …`. Real ids start at 1042, so `000`
   cannot collide with a deployed unit.

7. **Two new design-system primitives** (recorded in 02-design-system §4):
   `ChoiceChip`/`ChoiceRow` for one-of-N fields — the design source contains
   no `<select>` anywhere and section 06 needed five of them — and an optional
   inline `error` on `PortraitCard`, which is how a 409 lands on the card
   that caused it. `PROVIDER_CARD_SCAFFOLD` joins `CHASSIS_CARD_PROVIDER` in
   the sprite module: provider cards pin the chassis exactly as chassis cards
   pin the livery, so neither choice appears to reshape the other.

8. **Two loop hazards in the debounced patch, both closed.** (a) The schedule
   is never diffed while the trigger is not `scheduled`: the server stores
   `null`, the editor keeps its value so toggling back does not lose it, and
   comparing them would re-patch forever. (b) A successful PATCH response is
   adopted into the store (`FleetStore.applyAgent`) instead of waiting for the
   WS `agent-updated` frame — otherwise a dropped socket leaves the diff
   non-empty and the debounce re-sends a patch the server already applied.
   The frame that follows says the same thing, so nothing flickers.

9. **The 409 acceptance criterion named the wrong scaffold.** Verified against
   a server at `NAUARCH_SIM_ONLY=0`: waking a `custom-loop` agent returns
   `200` — WU-04's registry routes every scaffold the catalog does not claim
   as executable to the simulator — while `claude-code`, which *is* claimed
   but has no driver until WU-09, returns
   `409 SCAFFOLD_NOT_EXECUTABLE`. The UI renders whichever 409 arrives on the
   card that owns the choice (`SCAFFOLD_NOT_EXECUTABLE` → chassis,
   `PROVIDER_NOT_EXECUTABLE` → provider) and clears it when that choice
   changes; the criterion above is corrected to match the runtime.

10. **Profile presets apply only while the directive and grants are still a
    preset.** The prototype's modal always overwrote both on a profile change,
    which is harmless for a fresh spawn and destructive on `/agents/:id/config`
    where the text may be hand-written. Switching profile now keeps custom
    instructions and grants, and still behaves like the prototype for an
    untouched draft.

11. **The 1440×900 side-by-side against `template.html` was not run.** Every
    acceptance criterion above is covered by tests plus an end-to-end
    create/reconfigure against a live server, but the visual comparison in
    Verification is still outstanding — the browser could not be driven in the
    implementing session. Worth doing before WU-05 reuses these primitives at
    scale; anything it finds is a follow-up commit, not a re-spec.
