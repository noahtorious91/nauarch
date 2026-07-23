# Backlog (post-v1)

Ideas deliberately excluded from v1. Promote by writing a `wu-XX` spec and
adding a ROADMAP row.

## Drivers & execution
- **OpenAI / Google / OpenRouter / MiniMax / self-hosted (vLLM, Ollama)
  drivers** — the provider catalog + colors already exist as data; each
  becomes an `AgentRunner` implementation.
- **Container sandbox as default**; **microVM (Firecracker) sandbox**.
- **Custom-loop scaffold** (bespoke plan-act-reflect) and
  **assistants-runtime scaffold**.
- Run resumption after server restart (instead of marking unhealthy).
- Operator chat: talk to a running agent from the detail panel.

## Fleet & product
- Multi-operator auth / roles; cloud or LAN deployment story.
- Cost dashboards: $ estimates per provider/model from token counts.
- Agent templates/blueprints beyond the three profiles; template sharing.
- Fleet-wide policies (max tokens/day, blackout windows).
- Notifications (desktop/push) on unhealthy or completion.
- Region field becomes real (execution placement).

## Memory
- Shared memory pools / team memory; semantic (vector) recall.
- Memory quotas + compaction; automatic distillation of run transcripts.

## Ops
- Prometheus-style metrics endpoint; structured audit log export.
- E2E browser test suite (Playwright) for the dashboard.
