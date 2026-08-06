# WU-17 · Domain extension — memory substrate + temperature

**Status detail:** ready · **Depends on:** WU-04

## Goal

Add the two configuration axes the agent configurator exposes that the domain
model does not yet carry: `memoryType` (memory substrate) and `temperature`.
Server-side only — no UI. This unblocks WU-15, and lands the fields before any
surface reads them so the configurator is never wired to placeholders.

## Requirements

### Shared (`packages/shared`)

- `MEMORY_TYPE_KEYS` = `['stateless','session','vector','episodic','graph']`,
  `MemoryTypeKeySchema`, `MemoryTypeKey`.
- `MEMORY_TYPES` catalog — `{ key, code, label, description, gemShape,
  gemColor }` per [03-unit-identity.md §5](03-unit-identity.md), verbatim.
- `AgentSchema`: `temperature: z.number().min(0).max(1)` and
  `memoryType: MemoryTypeKeySchema`.
- `SpawnDraftSchema`: same two fields, defaults `0.5` and `'stateless'`.
- Replace `STATUS_COLORS` with the [§3](02-design-system.md) values and
  provider colors with the livery accents from
  [03-unit-identity.md §3](03-unit-identity.md).
- `SCAFFOLD_CHASSIS`: `ScaffoldKey → { chassis, code }` (`H-01`…`H-04`) and
  `PROVIDER_LIVERIES`: `ProviderKey → Livery` + `abbr`. Catalog data only —
  no rendering code in `shared` (the sprite module lives in the UI package,
  WU-14).

### Server (`apps/server`)

- Drizzle migration adding to `agents`:
  `temperature REAL NOT NULL DEFAULT 0.5`,
  `memory_type TEXT NOT NULL DEFAULT 'stateless'`. Both defaulted so the
  existing dev DB migrates without a backfill script.
- `repos/agents.ts` round-trips both fields.
- `PatchBodySchema` in `http/routes.ts` accepts `temperature` and
  `memoryType` (they are operator-editable config, like `model` and `tools`).
- Seed: give the 12 seeded agents a spread of substrates so the fleet grid has
  visible variety — at least one of each of the five, and temperatures that
  are not all 0.5.

### Out of scope

Anything that *reads* the fields — sprites (WU-14), configurator (WU-15),
dashboard (WU-05). No runner behavior change: `temperature` is stored and
surfaced but not yet passed to a driver (WU-09/WU-12 consume it, via
`RunContext.agent`).

## Acceptance criteria

- [ ] `pnpm test` green across the workspace; migration applies to a copy of
      the existing dev DB without data loss.
- [ ] `AgentSchema` rejects `temperature: 1.4` and `memoryType: 'psychic'`.
- [ ] `PATCH /api/agents/:id` round-trips both fields and rejects
      out-of-range values with the 400 `VALIDATION` envelope.
- [ ] Seed produces all five substrates; `GET /api/catalogs` exposes
      `memoryTypes`, `scaffoldChassis` and `providerLiveries`.
- [ ] No surface reads the fields yet — this WU changes no pixels.

## Verification

```sh
pnpm --filter @nauarch/server db:generate   # review the emitted SQL
pnpm test
cp apps/server/.data/nauarch.db /tmp/pre.db && pnpm db:migrate   # migrate a real DB
curl -s localhost:4177/api/catalogs | jq '.memoryTypes, .providerLiveries'
```

## Decisions

_(record deviations here during implementation)_
