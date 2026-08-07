import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MEMORY_TYPE_KEYS, SpawnDraftSchema, type Agent } from '@nauarch/shared';
import { buildApp } from '../app.js';
import { seed } from '../db/seed.js';

type App = Awaited<ReturnType<typeof buildApp>>;

let app: App;

beforeEach(async () => {
  app = await buildApp({ dbPath: ':memory:' });
  seed(app.ctx.db);
});

afterEach(async () => {
  await app.close();
});

const get = (url: string) => app.inject({ method: 'GET', url });
const post = (url: string, payload?: object) => app.inject({ method: 'POST', url, payload });

describe('GET /api/agents', () => {
  it('lists all seeded agents', async () => {
    const res = await get('/api/agents');
    expect(res.statusCode).toBe(200);
    expect(res.json().agents).toHaveLength(12);
  });

  it('filters by status, profile, and q', async () => {
    const active = await get('/api/agents?status=active');
    expect(active.json().agents.every((a: Agent) => a.status === 'active')).toBe(true);
    expect(active.json().agents.length).toBe(3);

    const coding = await get('/api/agents?profile=coding');
    expect(coding.json().agents.length).toBe(4);

    const q = await get('/api/agents?q=reviewer');
    expect(q.json().agents.map((a: Agent) => a.name)).toEqual(['code-reviewer-01']);

    const qTask = await get('/api/agents?q=ticket');
    expect(qTask.json().agents.length).toBeGreaterThan(0);
  });

  it('rejects unknown status values', async () => {
    const res = await get('/api/agents?status=zombie');
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION');
  });
});

describe('POST /api/agents (spawn)', () => {
  it('spawns one agent without a suffix and emits a feed event', async () => {
    const res = await post('/api/agents', { name: 'solo-agent', task: 'do a thing' });
    expect(res.statusCode).toBe(201);
    const [agent] = res.json().agents as Agent[];
    expect(agent.name).toBe('solo-agent');
    expect(agent.status).toBe('idle');
    expect(agent.id).toBe('AGT-1054');

    const events = await get('/api/fleet/events?n=5');
    expect(events.json().events[0].msg).toContain('spawned');
  });

  it('spawns count agents with -01…-0n suffixes', async () => {
    const res = await post('/api/agents', { name: 'swarm', count: 3, profile: 'research' });
    const agents = res.json().agents as Agent[];
    expect(agents.map((a) => a.name)).toEqual(['swarm-01', 'swarm-02', 'swarm-03']);
    expect(agents.every((a) => a.profile === 'research')).toBe(true);
  });

  it('falls back to <profile>-agent when name is blank', async () => {
    const res = await post('/api/agents', { profile: 'support' });
    expect(res.json().agents[0].name).toBe('support-agent');
  });

  it('continuous trigger spawns active; scheduled spawns with countdown', async () => {
    const cont = await post('/api/agents', { name: 'c1', trigger: 'continuous' });
    expect(cont.json().agents[0].status).toBe('active');

    const sched = await post('/api/agents', {
      name: 's1',
      trigger: 'scheduled',
      schedule: { mode: 'interval', every: 30, unit: 'minutes' },
    });
    const agent = sched.json().agents[0] as Agent;
    expect(agent.status).toBe('scheduled');
    expect(agent.nextRunSec).toBe(1800);
    expect(agent.schedule).toEqual({ mode: 'interval', every: 30, unit: 'minutes' });
  });

  it('clones memory from a source agent', async () => {
    const res = await post('/api/agents', { name: 'cloner', memorySource: 'clone:AGT-1042' });
    const agent = res.json().agents[0] as Agent;
    expect(agent.memory.version).toBe(1);
    expect(agent.memory.content).toContain('pnpm');
  });

  it('404s when the clone source is missing; 400s on invalid draft', async () => {
    const missing = await post('/api/agents', { memorySource: 'clone:AGT-9999' });
    expect(missing.statusCode).toBe(404);

    const invalid = await post('/api/agents', { count: 99 });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json().error.code).toBe('VALIDATION');
  });
});

describe('GET/PATCH/DELETE /api/agents/:id', () => {
  it('gets a single agent with memory and metrics', async () => {
    const res = await get('/api/agents/AGT-1042');
    expect(res.statusCode).toBe(200);
    expect(res.json().agent.memory.version).toBe(1);
    expect(res.json().agent.metrics.tasksDone).toBeGreaterThan(0);
  });

  it('404s with the error envelope for unknown ids', async () => {
    const res = await get('/api/agents/AGT-9999');
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toMatchObject({ code: 'NOT_FOUND' });
  });

  it('patches temperature and memoryType, rejecting out-of-range values', async () => {
    const ok = await app.inject({
      method: 'PATCH',
      url: '/api/agents/AGT-1042',
      payload: { temperature: 0.85, memoryType: 'graph' },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().agent).toMatchObject({ temperature: 0.85, memoryType: 'graph' });
    expect((await get('/api/agents/AGT-1042')).json().agent).toMatchObject({
      temperature: 0.85,
      memoryType: 'graph',
    });

    for (const payload of [{ temperature: 1.4 }, { temperature: -1 }, { memoryType: 'psychic' }]) {
      const bad = await app.inject({ method: 'PATCH', url: '/api/agents/AGT-1042', payload });
      expect(bad.statusCode).toBe(400);
      expect(bad.json().error.code).toBe('VALIDATION');
    }
  });

  it('patches mutable config only', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/agents/AGT-1042',
      payload: { name: 'renamed', model: 'claude-opus-4.6', claudeMd: '# new' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().agent).toMatchObject({ name: 'renamed', model: 'claude-opus-4.6', claudeMd: '# new' });

    const bad = await app.inject({
      method: 'PATCH',
      url: '/api/agents/AGT-1042',
      payload: { name: '' },
    });
    expect(bad.statusCode).toBe(400);
  });

  // The configurator edits every configuration field, so PATCH must carry all
  // of them (spec wu-15 Decisions).
  it('patches the whole configurator surface', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/agents/AGT-1042',
      payload: {
        task: 'triage the backlog',
        profile: 'research',
        provider: 'openai',
        model: 'gpt-5.1',
        region: 'eu-west-1',
        harness: { scaffold: 'cursor-agent', sandbox: 'container' },
        tools: { web_search: true },
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().agent).toMatchObject({
      task: 'triage the backlog',
      profile: 'research',
      provider: 'openai',
      model: 'gpt-5.1',
      region: 'eu-west-1',
      harness: { scaffold: 'cursor-agent', sandbox: 'container' },
      tools: { web_search: true },
    });

    const bad = await app.inject({
      method: 'PATCH',
      url: '/api/agents/AGT-1042',
      payload: { harness: { scaffold: 'telepathy', sandbox: 'container' } },
    });
    expect(bad.statusCode).toBe(400);
  });

  it('arms and disarms an idle agent when the trigger changes', async () => {
    const [agent] = (await post('/api/agents', { name: 'armable' })).json().agents as Agent[];
    expect(agent!.status).toBe('idle');

    const armed = await app.inject({
      method: 'PATCH',
      url: `/api/agents/${agent!.id}`,
      payload: { trigger: 'scheduled', schedule: { mode: 'interval', every: 2, unit: 'hours' } },
    });
    expect(armed.json().agent).toMatchObject({ status: 'scheduled', nextRunSec: 7200 });

    const disarmed = await app.inject({
      method: 'PATCH',
      url: `/api/agents/${agent!.id}`,
      payload: { trigger: 'ondemand' },
    });
    expect(disarmed.json().agent).toMatchObject({
      status: 'idle',
      schedule: null,
      nextRunSec: null,
    });
  });

  it('leaves a running agent where it is when the trigger changes', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/agents/AGT-1042',
      payload: { trigger: 'scheduled', schedule: { mode: 'interval', every: 5, unit: 'minutes' } },
    });
    // AGT-1042 is active: the schedule is stored, but nothing re-arms mid-run.
    expect(res.json().agent).toMatchObject({ status: 'active', trigger: 'scheduled' });
  });

  it('refuses to delete an active agent without force', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/api/agents/AGT-1042' });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('AGENT_ACTIVE');

    const forced = await app.inject({ method: 'DELETE', url: '/api/agents/AGT-1042?force=1' });
    expect(forced.statusCode).toBe(204);
    expect((await get('/api/agents/AGT-1042')).statusCode).toBe(404);
  });

  it('deletes a non-active agent without force', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/api/agents/AGT-1048' });
    expect(res.statusCode).toBe(204);
  });
});

describe('POST /api/agents/:id/actions', () => {
  it('wake: idle → active, resets counters, logs and feeds', async () => {
    const res = await post('/api/agents/AGT-1048/actions', { action: 'wake' });
    expect(res.statusCode).toBe(200);
    expect(res.json().agent.status).toBe('active');

    const logs = await get('/api/agents/AGT-1048/logs?n=1');
    expect(logs.json().entries[0].msg).toContain('manual wake');
    const events = await get('/api/fleet/events?n=1');
    expect(events.json().events[0].msg).toBe('manual wake');
  });

  it('wake on an active agent → 409 INVALID_TRANSITION', async () => {
    const res = await post('/api/agents/AGT-1042/actions', { action: 'wake' });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('INVALID_TRANSITION');
  });

  it('stop only works on active; kill sets the operator error', async () => {
    const stopIdle = await post('/api/agents/AGT-1048/actions', { action: 'stop' });
    expect(stopIdle.statusCode).toBe(409);

    const kill = await post('/api/agents/AGT-1042/actions', { action: 'kill' });
    expect(kill.json().agent).toMatchObject({ status: 'unhealthy', error: 'terminated by operator' });
  });

  it('restart clears the error and reactivates', async () => {
    const res = await post('/api/agents/AGT-1049/actions', { action: 'restart' });
    expect(res.json().agent).toMatchObject({ status: 'active', error: null, progress: 0 });
  });

  it('rejects unknown actions', async () => {
    const res = await post('/api/agents/AGT-1048/actions', { action: 'defenestrate' });
    expect(res.statusCode).toBe(400);
  });
});

describe('POST /api/agents/actions (bulk)', () => {
  it('returns per-id results with mixed outcomes', async () => {
    const res = await post('/api/agents/actions', {
      ids: ['AGT-1048', 'AGT-1042', 'AGT-9999'],
      action: 'wake',
    });
    expect(res.statusCode).toBe(200);
    const results = res.json().results;
    expect(results[0]).toMatchObject({ id: 'AGT-1048', ok: true });
    expect(results[1]).toMatchObject({ id: 'AGT-1042', ok: false, error: { code: 'INVALID_TRANSITION' } });
    expect(results[2]).toMatchObject({ id: 'AGT-9999', ok: false, error: { code: 'NOT_FOUND' } });
  });
});

describe('logs & memory routes', () => {
  it('tails logs with n', async () => {
    const res = await get('/api/agents/AGT-1042/logs?n=2');
    expect(res.json().entries).toHaveLength(2);
  });

  it('memory get/put/delete/history round-trip', async () => {
    const before = await get('/api/agents/AGT-1042/memory');
    expect(before.json().memory.version).toBe(1);

    const put = await app.inject({
      method: 'PUT',
      url: '/api/agents/AGT-1042/memory',
      payload: { content: 'imported notes' },
    });
    expect(put.json().agent.memory).toMatchObject({ version: 2, content: 'imported notes' });

    const del = await app.inject({ method: 'DELETE', url: '/api/agents/AGT-1042/memory' });
    expect(del.json().agent.memory).toMatchObject({ version: 3, content: '' });

    const history = await get('/api/agents/AGT-1042/memory/history');
    expect(history.json().history.map((m: { version: number }) => m.version)).toEqual([1, 2, 3]);
  });
});

describe('POST /api/agents/:id/handoff', () => {
  it('moves memory, bumps both versions, logs both sides + feed', async () => {
    const res = await post('/api/agents/AGT-1042/handoff', { toId: 'AGT-1048' });
    expect(res.statusCode).toBe(200);
    const { from, to } = res.json();
    expect(from.memory).toMatchObject({ version: 2, content: '' });
    expect(to.memory.version).toBe(1);
    expect(to.memory.content).toContain('pnpm');

    const fromLogs = await get('/api/agents/AGT-1042/logs?n=1');
    expect(fromLogs.json().entries[0].msg).toContain('handed off');
    const toLogs = await get('/api/agents/AGT-1048/logs?n=1');
    expect(toLogs.json().entries[0].msg).toContain('received');

    const events = await get('/api/fleet/events?n=2');
    const msgs = events.json().events.map((e: { msg: string }) => e.msg);
    expect(msgs.some((m: string) => m.includes('received'))).toBe(true);
    expect(msgs.some((m: string) => m.includes('handed off'))).toBe(true);
  });

  it('409s on self-handoff and empty source', async () => {
    const self = await post('/api/agents/AGT-1042/handoff', { toId: 'AGT-1042' });
    expect(self.statusCode).toBe(409);
    expect(self.json().error.code).toBe('SELF_HANDOFF');

    // AGT-1048 (refactor-bot-03) seeds without memory
    const empty = await post('/api/agents/AGT-1048/handoff', { toId: 'AGT-1042' });
    expect(empty.statusCode).toBe(409);
    expect(empty.json().error.code).toBe('EMPTY_MEMORY');
  });
});

describe('fleet routes', () => {
  it('summary counts statuses, profiles, and health segments', async () => {
    const res = await get('/api/fleet/summary');
    const summary = res.json().summary;
    expect(summary.total).toBe(12);
    expect(summary.counts).toMatchObject({ active: 3, scheduled: 2, idle: 3, unhealthy: 2, paused: 2 });
    expect(summary.profiles).toMatchObject({ coding: 4, research: 4, support: 4 });
    const pctSum = summary.healthSegments.reduce((s: number, seg: { pct: number }) => s + seg.pct, 0);
    expect(pctSum).toBeGreaterThan(99);
    expect(pctSum).toBeLessThan(101);
  });

  it('events returns newest first with n cap', async () => {
    await post('/api/agents/AGT-1048/actions', { action: 'wake' });
    const res = await get('/api/fleet/events?n=1');
    expect(res.json().events).toHaveLength(1);
    expect(res.json().events[0].msg).toBe('manual wake');
  });

  it('catalogs exposes shared data', async () => {
    const res = await get('/api/catalogs');
    const body = res.json();
    expect(body.providers).toHaveLength(6);
    expect(body.executableProviders).toEqual(['anthropic']);
    expect(body.tools).toHaveLength(12);
    expect(body.presets.coding.tools).toContain('bash');
    expect(SpawnDraftSchema.parse({})).toBeTruthy();
  });

  it('catalogs exposes the sprite catalogs the UI renders identity from', async () => {
    const body = (await get('/api/catalogs')).json();
    expect(Object.keys(body.memoryTypes)).toEqual([...MEMORY_TYPE_KEYS]);
    expect(body.memoryTypes.vector).toMatchObject({ code: 'M-02', gemShape: 'hexagon' });
    expect(body.scaffoldChassis['claude-code']).toMatchObject({ code: 'H-01', chassis: 'HAULER' });
    expect(body.providerLiveries.anthropic).toMatchObject({ abbr: 'ANT' });
    expect(body.providerLiveries.anthropic.palette.H).toBe('#f5b301');
    expect(body.neutralLivery.V).toBe('#101010');
  });
});
