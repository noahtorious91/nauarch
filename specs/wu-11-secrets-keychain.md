# WU-11 · Secrets store — Keychain-backed provider credentials

**Status detail:** needs-refinement · **Depends on:** WU-03 (retrofits WU-09's
credential resolver if already landed)

## Goal

Provider API keys live in the macOS Keychain — never in the repo, `.env`
files, SQLite, logs, fleet events, or API responses. Every driver obtains
credentials through the single `CredentialsResolver` seam defined in WU-04,
so swapping the backend requires zero driver changes.

## Requirements

- `apps/server/src/secrets/` — `SecretsStore` interface:
  `get(provider)`, `set(provider, value)`, `delete(provider)`,
  `status()` → per-provider `{ configured: boolean }`. Values are write-only
  past this boundary.
- **Backends**:
  - `keychain` (default on darwin): generic passwords, service `nauarch`,
    account = provider key. Implementation decided at refinement:
    `@napi-rs/keyring` (maintained native binding, cross-platform) vs
    shelling out to `/usr/bin/security` (zero-dep, darwin-only). If native,
    add to `allowBuilds` in `pnpm-workspace.yaml`.
  - `env` (fallback, non-darwin/CI): `NAUARCH_KEY_<PROVIDER>` plus the
    conventional names (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`,
    `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENROUTER_API_KEY`). A set env var
    always wins over the keychain (explicit beats stored).
- **REST** (extends the WU-03 surface): `GET /api/providers` → catalog +
  `configured` flag per provider; `PUT /api/providers/:key/credential`
  (write-only body, 204, value never echoed);
  `DELETE /api/providers/:key/credential`. Feed/WS events announce
  "credential updated" without values.
- The orchestrator's `CredentialsResolver` (env-only since WU-04) switches to
  the `SecretsStore`; the WU-09 driver must need no code change.
- **Redaction**: a scrubber guarantees secret values never appear in agent
  logs, fleet events, or server logs (canary-secret test).
- **UI hook (minimal)**: provider rows in the spawn modal show a
  configured/unconfigured badge; masked, write-only key entry lives in a
  small settings pane (scope decided at refinement — may be a later WU).
- **Docs**: README section — where keys live, how to inspect/remove them via
  Keychain Access.app or the `security` CLI.

## Out of scope

Multi-operator key scoping, OAuth device flows, provider base-URL settings
(Ollama's URL is non-secret config and arrives in WU-13).

## Acceptance criteria

- [ ] Setting a key via the API stores it in the Keychain (verifiable with
      `security find-generic-password -s nauarch`) and flips `configured`;
      no endpoint ever returns the value.
- [ ] Resolver precedence test: env set → env wins; env unset → keychain;
      neither → `undefined` and runs fail with the `auth` taxonomy error.
- [ ] Canary redaction test: a run that tries to print its key produces
      `***` in logs and feed.
- [ ] Non-darwin/CI path: env backend passes the same suite (keychain suite
      skipped, not failed).
- [ ] WU-09 driver acquires its key through the store with no driver change.

## Verification

`pnpm test --filter server` plus a manual keychain round-trip on macOS.

## Decisions

_(record deviations here during implementation)_
