# Backlog (post-v1)

Ideas deliberately excluded from v1. Promote by writing a `wu-XX` spec and
adding a ROADMAP row.

## Drivers & execution
- ~~OpenAI / Google / OpenRouter / MiniMax / self-hosted (vLLM, Ollama)
  drivers — each becomes an `AgentRunner` implementation.~~ **Promoted &
  reshaped**: one Vercel AI SDK driver covers the API providers (WU-12);
  Ollama rides it keylessly (WU-13); keys live in the Keychain (WU-11).
  Remaining here: vLLM/`selfhosted` polish beyond openai-compatible
  passthrough, MiniMax verification.
- **Container sandbox as default**; **microVM (Firecracker) sandbox**.
- ~~Custom-loop scaffold (bespoke plan-act-reflect)~~ **promoted into WU-12**
  (it is the AI SDK driver's scaffold); **assistants-runtime scaffold** stays
  here.
- Run resumption after server restart (instead of marking unhealthy).
- Operator chat: talk to a running agent from the detail panel.

## Fleet & product
- Multi-operator auth / roles; cloud or LAN deployment story.
- Cost dashboards: $ estimates per provider/model from token counts.
- Agent templates/blueprints beyond the three profiles; template sharing.
- Fleet-wide policies (max tokens/day, blackout windows).
- Notifications (desktop/push) on unhealthy or completion.
- Region field becomes real (execution placement).

## Design
- **Fourth chassis sprite** (working name **STATION**) for `assistants-api`,
  which currently reuses SCOUT — see
  [03-unit-identity.md §4](03-unit-identity.md). Escalate out of the backlog
  if WU-05's grid proves two scaffolds sharing a silhouette is confusing.
- Sprite raster cache (canvas → data-URI keyed by
  `provider|scaffold|memoryType|size`) if DOM facets do not hold 60fps in a
  30+ agent grid. Fallback is specified in
  [03-unit-identity.md §7](03-unit-identity.md).
- CRT `scanline` overlay: the keyframe ships in the design system but no
  surface uses it yet.
- Light theme, or any theme at all beyond the one — the token module makes it
  possible; nothing in v1 needs it.

## Memory
- Shared memory pools / team memory; semantic (vector) recall.
- `memoryType` becomes functional rather than declarative: `vector` actually
  embeds, `graph` actually builds a graph. WU-17 stores the substrate; no
  runner behaves differently by it yet.
- Memory quotas + compaction; automatic distillation of run transcripts.

## Ops
- Prometheus-style metrics endpoint; structured audit log export.
- E2E browser test suite (Playwright) for the dashboard.
