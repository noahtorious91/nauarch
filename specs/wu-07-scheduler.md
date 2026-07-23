# WU-07 · Scheduler

**Status detail:** needs-refinement · **Depends on:** WU-04

## Goal

Real server-side scheduling: scheduled agents fire on time, across restarts,
with sane missed-run behavior. Replaces the WU-04 placeholder re-arming.

## Requirements

- Persist `nextRunAt` (absolute timestamp) on scheduled agents; derived from
  `ScheduleSpec` (interval anchor = startDate/startTime or last fire; cron
  via `croner` or equivalent well-maintained lib — no hand-rolled cron
  parsing).
- Scheduler loop in the server (single interval tick, ~1s): due agents →
  `wake` through the same ActionBus path as manual wakes (queue/cap rules
  apply), then compute the following `nextRunAt`.
- Missed runs (server was down past `nextRunAt`): fire ONCE on boot if within
  a grace window (config, default 10 min), otherwise skip to the next
  occurrence and emit a `schedule` feed event noting the skip.
- Pausing a scheduled agent suspends firing; wake/restart re-arms.
- UI countdowns (`nextRunSec`) derive from `nextRunAt` client-side — no
  per-second server pushes.
- `POST /schedule/estimate` (from WU-06) reuses the same computation module.

## Out of scope

Calendar/timezone UI (store UTC, render local), overlapping-run policy beyond
"skip if already active" (emit event when skipped).

## Acceptance criteria

- [ ] Interval agent (every 2s at high sim speed) fires repeatedly; log/feed
      show `⏱ schedule fired` equivalents; `nextRunAt` advances correctly.
- [ ] Cron correctness unit tests against known expressions/times.
- [ ] Restart test: stop server with a due-in-past agent → within grace fires
      once on boot; beyond grace skips with event. (Simulated clock in
      tests.)
- [ ] Already-active scheduled agent at fire time → skipped + event, next
      occurrence computed.
- [ ] Paused agent never fires.

## Verification

`pnpm test --filter server` (simulated clock suite); manual: schedule a
1-minute agent in `pnpm dev`, watch it fire; restart server mid-countdown.

## Decisions

_(record deviations here during implementation)_
