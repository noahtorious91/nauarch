# WU-01 · Monorepo scaffold

**Status detail:** ready · **Depends on:** —

## Goal

A running TypeScript monorepo skeleton: one command starts the server and the
web app; CI-grade lint/test/typecheck scripts exist; the dark FLEETCTL shell
renders.

## Requirements

1. pnpm workspaces at repo root:
   - `apps/web` — Vite + React 18 + TypeScript.
   - `apps/server` — Fastify + TypeScript, run via `tsx watch` in dev.
   - `packages/shared` — plain TS library (placeholder `src/index.ts` export),
     consumed by both apps via workspace protocol.
2. Root `package.json` scripts: `dev` (server + web concurrently), `build`,
   `test` (vitest across workspaces), `lint`, `typecheck`. Root
   `tsconfig.base.json` with `strict: true`; each package extends it.
3. Tooling: eslint (typescript-eslint, flat config) + prettier; vitest
   configured in each package (a trivial passing test per package).
4. Server: `GET /api/health` → `{ ok: true, version }`. Listens on
   `127.0.0.1:4177`. CORS allows the Vite dev origin; Vite dev server proxies
   `/api` and `/ws` to `:4177`.
5. Web shell: full-viewport dark page matching the prototype's frame —
   background `#0c0d0f`, IBM Plex Mono (self-host via `@fontsource/ibm-plex-mono`;
   no Google Fonts network dependency), header bar with the FLEETCTL wordmark +
   "agent control plane" subtitle and a live clock, empty main area with
   "fleet offline" placeholder. Grid: `236px 1fr 384px` columns, `54px` header
   row (see `prototype/extracted/template.html` root div).

   > **Superseded — do not copy from this item.** This shell and its palette
   > were replaced wholesale by [WU-14](wu-14-design-system.md) when the agent
   > configurator became the product's visual language. Kept as the record of
   > what WU-01 shipped; [02-design-system.md](02-design-system.md) is what
   > any new UI reads.
6. `.env.example` documenting `NAUARCH_PORT`, `NAUARCH_DB_PATH` (used from
   WU-02 on).

## Out of scope

Any domain types, persistence, API beyond health, UI beyond the shell.

## Acceptance criteria

- [ ] `pnpm install && pnpm dev` starts both apps; the shell page renders at
      the Vite URL with the header and ticking clock.
- [ ] `curl localhost:4177/api/health` returns `{ ok: true, ... }`; the web
      app fetches it through the Vite proxy and shows a green "server: ok"
      dot in the header when reachable.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test` all pass from a clean clone.
- [ ] `packages/shared` is imported by both apps (even trivially) proving the
      workspace wiring.

## Verification

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test
pnpm dev   # visit web URL: header + clock + server:ok; curl the health endpoint
```

## Decisions

- `packages/shared` is consumed as TypeScript source (`exports` → `./src/index.ts`,
  the internal-package pattern): tsx, Vite, and vitest all resolve it directly,
  so shared needs no build step. Consequently the server's `build` bundles with
  esbuild to CJS (`dist/index.cjs`, run via `pnpm --filter @nauarch/server start`);
  the entry uses an async `main()` because top-level await can't bundle to CJS.
- Web ships an SSR smoke test (`App.test.tsx` via `renderToString`, no jsdom
  dependency) asserting the header, clock, and "fleet offline" placeholder
  render, in addition to the trivial `formatClock` unit test.
- `prototype/**` is excluded from eslint — extracted reference sources, not
  product code.
- pnpm 11 requires explicit approval for dependency build scripts:
  `allowBuilds: { esbuild: true }` in `pnpm-workspace.yaml`.
- Clock format matches the prototype's `nowStr()`: local time, zero-padded
  `HH:MM:SS`.
