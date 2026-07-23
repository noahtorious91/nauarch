# nauarch — working conventions

nauarch is an agent control plane (dashboard + orchestrator for fleets of AI
agents), built spec-first from the prototype in `prototype/`. UI display name:
**FLEETCTL**.

## Session workflow (spec-driven development)

Work proceeds in units of work (WUs), one per session, tracked in `ROADMAP.md`:

1. Read `ROADMAP.md`. Pick the topmost WU with status `todo` whose dependencies
   are `done`.
2. Read its spec in `specs/`, plus `specs/01-domain-model.md`. If the spec is
   marked `needs-refinement`, refine it FIRST (against
   `prototype/extracted/template.html` and `app.dc.js`), commit the refined
   spec, then implement.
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
  vanilla-CSS dark terminal aesthetic per the prototype (IBM Plex Mono,
  background `#0c0d0f`, accent `#4cd07d`).
- Tests: vitest. Every WU ships with the tests its spec demands.
- Conventional-ish commits: `wu-03: add agent action endpoints`.

## Source-of-truth precedence

1. `specs/` — what we build (requirements, acceptance criteria).
2. `prototype/extracted/` — design + behavioral *intent* where specs are silent.
3. The prototype simulates with randomness; the product replaces randomness
   with real runners, real schedules, real persistence. Never port
   `Math.random()` behavior into non-simulation code paths.

## Commands

- `python3 prototype/extract.py` — regenerate readable prototype sources.
- (After WU-01) `pnpm dev` — run server + web concurrently; `pnpm test` — all
  workspace tests; `pnpm lint`.
