# WU-02 · Domain types + persistence

**Status detail:** ready · **Depends on:** WU-01

## Goal

The entire domain model of `specs/01-domain-model.md` exists as code: zod
schemas + inferred TS types in `packages/shared`, a Drizzle/SQLite database in
`apps/server`, a repository layer, and a seed script.

## Requirements

1. `packages/shared/src/domain.ts` (+ `catalogs.ts`):
   - zod schemas: `Agent`, `AgentStatus`, `Profile`, `Memory`, `ScheduleSpec`
     (discriminated union interval|cron), `HarnessConfig`, `AgentMetrics`,
     `LogEntry`, `FleetEvent`, `SpawnDraft`.
   - Catalog data: providers (+models, colors), scaffolds, sandboxes, tools,
     profile presets (tools + CLAUDE.md templates copied verbatim from
     `prototype/extracted/app.dc.js`).
   - All types exported via inference (`z.infer`); no duplicate interfaces.
2. `apps/server/src/db/`:
   - Drizzle schema: tables `agents`, `agent_logs`, `fleet_events`,
     `memory_versions` (append-only history; `agents` holds current memory
     inline). JSON columns (`claudeMd` aside) validated through zod at the
     repo boundary.
   - SQLite file at `NAUARCH_DB_PATH` (default `.data/nauarch.db`,
     gitignored). Migrations via `drizzle-kit`; `pnpm db:migrate` and
     `pnpm db:studio` scripts.
3. Repository layer (`apps/server/src/repos/`): typed functions —
   `agents.create/get/list(filter)/update/patchStatus/remove`,
   `logs.append/tail(agentId, n)`, `events.append/recent(n)`,
   `memory.checkpoint/replace/clear/history(agentId)`. No raw SQL outside
   this layer.
4. Seed script `pnpm db:seed`: creates ~12 deterministic agents across the
   three profiles/statuses (fixed seed, no `Math.random()`) so the UI has
   data before runners exist. Idempotent (wipes + recreates).
5. ID generation: `AGT-<n>` with `n` monotonic from a `meta` table counter
   starting at 1042 (prototype homage).

## Out of scope

HTTP endpoints (WU-03), any runner logic (WU-04), schedule *evaluation*
(WU-07 — storing `schedule` JSON is in scope here).

## Acceptance criteria

- [ ] `pnpm db:migrate && pnpm db:seed` produces a DB; re-running is safe.
- [ ] Vitest unit tests (in-memory / temp-file SQLite) cover: agent CRUD,
      status patch, log append+tail ordering, event recency ordering, memory
      checkpoint → history growth + version increments, handoff-shaped
      operations at the repo level (clear + replace).
- [ ] zod round-trip test: every seeded agent parses through the `Agent`
      schema unchanged.
- [ ] `pnpm typecheck` clean; apps compile importing shared domain types.

## Verification

```sh
pnpm db:migrate && pnpm db:seed && pnpm db:seed   # idempotent
pnpm test --filter server --filter shared
```

## Decisions

_(record deviations here during implementation)_
