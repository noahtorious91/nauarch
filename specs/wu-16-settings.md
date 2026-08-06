# WU-16 · Settings surface

**Status detail:** needs-refinement · **Depends on:** WU-14

## Goal

One place to see and change how the control plane itself runs, in the same
visual language as every other surface. Today this state is scattered across
environment variables (`apps/server/src/config.ts`) with no way to inspect it
from the UI.

## Requirements

Route `/settings`, laid out with the configurator's numbered-section pattern —
this surface is the clearest test of whether the design system generalizes
beyond the screen it was drawn for.

| # | Section | Contents | Source |
|---|---------|----------|--------|
| 01 | RUNTIME | `maxConcurrentRuns`, `simOnly`, sim `speed` / `failureRate` / `checkpointRate` / `logRate`, `workspaceRoot` | WU-04 `ServerConfig` |
| 02 | CREDENTIALS | per-provider key status — **set / not set only**, write-only entry | WU-11 |
| 03 | CONNECTIONS | Ollama base URL and discovered models | WU-13 |
| 04 | DISPLAY | `compactSidebar`, `previewPixelScale` (8–20), `showAdvancedByDefault`, `enableToolsSection` | configurator `data-props` |
| 05 | ABOUT | version, DB path, uptime, WS state, fleet counts | `/api/health`, `/fleet/summary` |

Section 04 is the configurator's own prop set promoted to real settings —
they were authored as knobs and should behave as such. Client-side only,
persisted to `localStorage`.

Sections 01–03 need a server API that does not exist yet: `GET /api/config`
returning effective config with each value's provenance (default / env /
override), and `PATCH /api/config` for the runtime-adjustable subset.
Deciding which values are live-editable versus restart-only is the main
refinement question.

### Credentials

Never render a key, not even masked, and never return one from the server.
`GET` reports presence only; `PUT /api/credentials/:provider` is write-only;
`DELETE` clears. Until WU-11 lands the Keychain store, this section shows
env-var presence read-only and says so.

## Out of scope

Auth and multi-user settings (WU-10). Any change to how config is *loaded* —
`loadConfig()` stays the source of defaults.

## Refinement questions

1. Which `ServerConfig` values are safely live-editable? `simOnly` and the sim
   rates are; `workspaceRoot` almost certainly is not.
2. Does `PATCH /api/config` persist (a `config` table / file) or apply only
   for the process lifetime? Persisting means config has two sources — env and
   DB — and a precedence rule the spec must state.
3. Does this surface need the WU-10 auth token before it can expose
   credential presence at all?

## Acceptance criteria

- [ ] Every section renders in the design system; no raw hex; no bespoke
      controls that do not exist in `packages/ui`.
- [ ] Runtime changes take effect without restart where the spec says they
      do, and say so plainly where they do not.
- [ ] No API response, log line or DOM node ever contains a credential value;
      an explicit test asserts this.
- [ ] Display settings persist across reload and visibly change the
      configurator and shell.
- [ ] Tests: config API round-trip incl. provenance, credential
      presence-without-value, display-settings persistence.

## Verification

`pnpm dev`, change each setting and observe the effect; `pnpm test`.

## Decisions

_(record deviations here during implementation)_
