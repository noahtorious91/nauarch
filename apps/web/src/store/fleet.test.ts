import { describe, expect, it } from 'vitest';
import type { Agent, FleetEvent, LogEntry } from '@nauarch/shared';
import { EMPTY_STATE, FEED_LIMIT, applyFrame, hydrateAgents, type FleetState } from './fleet.js';

const now = new Date().toISOString();

const agent = (id: string, over: Partial<Agent> = {}): Agent =>
  ({
    id,
    name: `unit-${id}`,
    profile: 'coding',
    provider: 'anthropic',
    model: 'claude-sonnet-4.6',
    region: 'us-east-1',
    status: 'idle',
    harness: { scaffold: 'claude-code', sandbox: 'local-shell' },
    trigger: 'ondemand',
    schedule: null,
    task: null,
    progress: 0,
    elapsedSec: 0,
    nextRunSec: null,
    idleForSec: null,
    error: null,
    claudeMd: '',
    tools: {},
    temperature: 0.5,
    memoryType: 'stateless',
    memory: { content: '', version: 0, sizeKb: 0, updatedAt: now },
    metrics: { tasksDone: 0, errRatePct: 0, tokensK: 0, latencyMs: 0, cpuPct: 0, uptimeHours: 0 },
    createdAt: now,
    updatedAt: now,
    ...over,
  }) as Agent;

const event = (msg: string): FleetEvent => ({
  t: now,
  agentId: 'AGT-1042',
  agentName: 'unit',
  kind: 'action',
  msg,
  lvl: 'info',
});

const log = (agentId: string, msg: string): LogEntry => ({ agentId, t: now, lvl: 'info', msg });

describe('hydrateAgents', () => {
  it('orders agents numerically, not lexically', () => {
    const state = hydrateAgents(EMPTY_STATE, [agent('AGT-1100'), agent('AGT-1042'), agent('AGT-999')]);
    expect(state.order).toEqual(['AGT-999', 'AGT-1042', 'AGT-1100']);
  });

  it('replaces rather than merges, so a reconnect drops deleted agents', () => {
    const first = hydrateAgents(EMPTY_STATE, [agent('AGT-1042'), agent('AGT-1043')]);
    const second = hydrateAgents(first, [agent('AGT-1042')]);
    expect(Object.keys(second.agents)).toEqual(['AGT-1042']);
    expect(second.order).toEqual(['AGT-1042']);
  });
});

describe('applyFrame', () => {
  it('upserts an agent and keeps roster order stable', () => {
    let state = hydrateAgents(EMPTY_STATE, [agent('AGT-1042'), agent('AGT-1044')]);
    state = applyFrame(state, { kind: 'agent-updated', agent: agent('AGT-1043') });
    expect(state.order).toEqual(['AGT-1042', 'AGT-1043', 'AGT-1044']);

    state = applyFrame(state, {
      kind: 'agent-updated',
      agent: agent('AGT-1043', { status: 'active', progress: 40 }),
    });
    expect(state.order).toEqual(['AGT-1042', 'AGT-1043', 'AGT-1044']);
    expect(state.agents['AGT-1043']!.progress).toBe(40);
  });

  it('keeps the feed newest-first and capped', () => {
    let state = EMPTY_STATE;
    for (let i = 0; i < FEED_LIMIT + 10; i++) state = applyFrame(state, { kind: 'event', event: event(`e${i}`) });
    expect(state.events).toHaveLength(FEED_LIMIT);
    expect(state.events[0]!.msg).toBe(`e${FEED_LIMIT + 9}`);
  });

  it('drops log frames for agents nothing is subscribed to', () => {
    const state = applyFrame(EMPTY_STATE, { kind: 'log', entry: log('AGT-1042', 'hi') });
    expect(state).toBe(EMPTY_STATE);
  });

  it('appends log frames for subscribed agents', () => {
    let state: FleetState = { ...EMPTY_STATE, logs: { 'AGT-1042': [] as LogEntry[] } };
    state = applyFrame(state, { kind: 'log', entry: log('AGT-1042', 'one') });
    state = applyFrame(state, { kind: 'log', entry: log('AGT-1042', 'two') });
    expect(state.logs['AGT-1042']!.map((l) => l.msg)).toEqual(['one', 'two']);
  });

  it('stores the latest summary', () => {
    const summary = {
      total: 1,
      counts: { active: 1, scheduled: 0, idle: 0, unhealthy: 0, paused: 0 },
      profiles: { coding: 1, research: 0, support: 0 },
      healthSegments: [{ status: 'active' as const, count: 1, pct: 100 }],
      last24h: { tasksCompleted: 0, errors: 0, spawns: 0, tokensK: 0 },
    };
    expect(applyFrame(EMPTY_STATE, { kind: 'summary', summary }).summary).toEqual(summary);
  });
});
