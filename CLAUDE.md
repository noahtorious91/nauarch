# nauarch — working conventions

nauarch is an agent control plane (dashboard + orchestrator for fleets of AI
agents), built spec-first from the prototype in `prototype/`. UI display name:
**FLEETCTL**.

## Session workflow (spec-driven development)

Work proceeds in units of work (WUs), one per session, tracked in `ROADMAP.md`:

1. Read `ROADMAP.md`. Pick the topmost WU with status `todo` whose dependencies
   are `done`.
2. Read its spec in `specs/`, plus `specs/01-domain-model.md`. For any UI work
   also read `specs/02-design-system.md` and `specs/03-unit-identity.md`. If
   the spec is marked `needs-refinement`, refine it FIRST (against
   `design/configurator/extracted/` for appearance and
   `prototype/extracted/` for fleet behavior), commit the refined spec, then
   implement.
3. Set the WU to `in-progress` in `ROADMAP.md`. Implement on a branch named
   `wu-XX-<slug>`. Follow the spec's acceptance criteria exactly; if reality
   forces a deviation, record it in the spec's **Decisions** section in the
   same commit.
4. Run the spec's **Verification** steps. All tests green before merging.
5. Set the WU to `done`, merge to `main`, push. Never leave `ROADMAP.md` stale.

Specs are code: changes to behavior require a spec edit in the same PR/commit.

## Conventions

- TypeScript everywhere, `strict: true`. Package manager: **pnpm**.
- Domain types and zod schemas live ONLY in `packages/shared`; apps import
  them, never redefine them.
- Server: Fastify + WebSocket. Persistence: SQLite via Drizzle (file DB,
  gitignored). Web: Vite + React, no CSS framework — inline-style /
  vanilla-CSS.
- **All UI reads from `specs/02-design-system.md`.** Colors, type and
  primitives come from `@nauarch/ui`; a lint rule rejects raw hex outside its
  token module. Never hardcode a color, and never copy the fleet prototype's
  older green-on-`#0c0d0f` palette — it is superseded.
- Tests: vitest. Every WU ships with the tests its spec demands.
- Conventional-ish commits: `wu-03: add agent action endpoints`.

## Source-of-truth precedence

1. `specs/` — what we build (requirements, acceptance criteria).
2. `design/configurator/extracted/` — the **visual language**: tokens,
   typography, primitives, sprites, copy voice. Authoritative wherever the
   specs are silent about appearance.
3. `prototype/extracted/` — **fleet behavior** and information architecture
   (what a card shows, how filters compose). Its *appearance* is superseded
   by (2); do not port its palette or fonts.
4. The prototype simulates with randomness; the product replaces randomness
   with real runners, real schedules, real persistence. Never port
   `Math.random()` behavior into non-simulation code paths.

## Commands

- `python3 tools/extract_bundle.py <bundle.html> <outdir> [--fonts <dir>]` —
  regenerate readable sources from either dc-runtime bundle:
  ```sh
  python3 tools/extract_bundle.py "prototype/Fleet Control.html" prototype/extracted
  python3 tools/extract_bundle.py "design/configurator/Agent Configurator (standalone).html" \
      design/configurator/extracted --fonts apps/web/public/fonts
  ```
  Extracted sources are committed; `--fonts` output is gitignored build input,
  so run the configurator line above once after a fresh clone or `pnpm dev`
  will 404 on `/fonts/*`.
- `node tools/port_sprite_data.mjs` — regenerate
  `packages/ui/src/sprite/facets.generated.ts` from the configurator's facet
  polygons. Never hand-edit the generated file.
- (After WU-01) `pnpm dev` — run server + web concurrently; `pnpm test` — all
  workspace tests; `pnpm lint`.
