// Integration tests for the execution heart: REST action → orchestrator →
// simulated driver → persistence + bus. Runs at a high simSpeed so a whole
// task completes in tens of milliseconds.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import {
  KILLED_BY_OPERATOR,
  SERVER_RESTARTED_MID_RUN,
  ServerFrameSchema,
  type Agent,
  type FleetEvent,
  type ServerFrame,
} from '@nauarch/shared';
import { buildApp, type BuildOptions } from './app.js';
import { seed } from './db/seed.js';
import { SIM_ERRORS } from './runners/sim.js';

type App = Awaited<ReturnType<typeof buildApp>>;

const FAST = { speed: 500, failureRate: 0, checkpointRate: 0.2 };

const opened: App[] = [];

async function makeApp(options: BuildOptions = {}): Promise<App> {
  const app = await buildApp({
    dbPath: ':memory:',
    ...options,
    config: { sim: FAST, ...options.config },
  });
  seed(app.ctx.db);
  opened.push(app);
  return app;
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((app) => app.close()));
});

const until = async (pred: () => boolean, ms = 5000, what = 'condition') => {
  const start = Date.now();
  while (!pred()) {
    if (Date.now() - start > ms) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 5));
  }
};

const act = (app: App, id: string, action: string) =>
  app.inject({ method: 'POST', url: `/api/agents/${id}/actions`, payload: { action } });

const agentOf = (app: App, id: string): Agent => app.ctx.repos.agents.get(id)!;

const logsOf = (app: App, id: string): string[] =>
  app.ctx.repos.logs.tail(id, 200).map((e) => e.msg);

const eventsFor = (app: App, id: string): FleetEvent[] =>
  app.ctx.repos.events.recent(200).filter((e) => e.agentId === id);

// AGT-1048 is seeded idle · ondemand · claude-code; AGT-1049 unhealthy.
const IDLE = 'AGT-1048';
const UNHEALTHY = 'AGT-1049';

describe('wake → run → completion', () => {
  it('drives an ondemand agent through a full run back to idle', async () => {
    const app = await makeApp();
    const before = agentOf(app, IDLE);
    const updates: Agent[] = [];
    app.ctx.bus.on('agent-updated', (a) => {
      if (a.id === IDLE) updates.push(a);
    });

    const res = await act(app, IDLE, 'wake');
    expect(res.statusCode).toBe(200);
    expect(res.json().agent.status).toBe('active');
    expect(app.ctx.orchestrator.activeRunCount()).toBe(1);

    await until(() => agentOf(app, IDLE).status === 'idle', 5000, 'run to complete');

    const after = agentOf(app, IDLE);
    expect(after.metrics.tasksDone).toBe(before.metrics.tasksDone + 1);
    expect(after.metrics.tokensK).toBeGreaterThan(before.metrics.tokensK);
    expect(after.progress).toBe(0);
    expect(after.idleForSec).toBe(0);
    expect(app.ctx.orchestrator.activeRunCount()).toBe(0);

    // Progress rose monotonically through intermediate values before reset.
    const midRun = updates.map((a) => a.progress).filter((p) => p > 0 && p < 100);
    expect(midRun.length).toBeGreaterThan(3);
    expect([...midRun].sort((x, y) => x - y)).toEqual(midRun);

    const logs = logsOf(app, IDLE);
    expect(logs.some((m) => m.startsWith('✓ complete'))).toBe(true);
    expect(logs.some((m) => m.startsWith('💾 memory checkpoint saved'))).toBe(true);
    expect(agentOf(app, IDLE).memory.version).toBeGreaterThan(before.memory.version);

    const completed = eventsFor(app, IDLE).find((e) => e.kind === 'complete');
    expect(completed).toMatchObject({ lvl: 'ok' });
    expect(completed?.msg).toContain('completed');
  });

  it('streams log frames over the WS channel while the run is live', async () => {
    const app = await makeApp({ config: { sim: { ...FAST, speed: 40 } } });
    await app.listen({ host: '127.0.0.1', port: 0 });
    const address = app.server.address();
    if (typeof address === 'string' || !address) throw new Error('no port');

    const ws = new WebSocket(`ws://127.0.0.1:${address.port}/ws`);
    await new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
    });
    const frames: ServerFrame[] = [];
    ws.on('message', (raw) => frames.push(ServerFrameSchema.parse(JSON.parse(String(raw)))));
    ws.send(JSON.stringify({ kind: 'subscribe-logs', agentId: IDLE }));
    await new Promise((r) => setTimeout(r, 20));

    await act(app, IDLE, 'wake');
    // The wake action itself logs a line; wait for lines the *run* streamed.
    const runLines = () =>
      frames.filter(
        (f) => f.kind === 'log' && f.entry.agentId === IDLE && !f.entry.msg.includes('manual wake'),
      );
    await until(
      () => runLines().length > 0 && frames.some((f) => f.kind === 'agent-updated' && f.agent.progress > 0),
      5000,
      'streamed log + progress frames',
    );
    ws.close();
  });

  it('continuous agents chain straight into the next run', async () => {
    const app = await makeApp();
    const spawn = await app.inject({
      method: 'POST',
      url: '/api/agents',
      payload: { name: 'looper', trigger: 'continuous', task: 'watch the queue' },
    });
    const id = (spawn.json().agents[0] as Agent).id;
    expect(agentOf(app, id).status).toBe('active');
    expect(app.ctx.orchestrator.activeRunCount()).toBe(1);

    await until(() => agentOf(app, id).metrics.tasksDone >= 2, 5000, 'two chained runs');
    expect(agentOf(app, id).status).toBe('active');
    expect(logsOf(app, id).filter((m) => m.startsWith('▸ run started')).length).toBeGreaterThan(0);
  });

  it('scheduled agents re-arm with a fresh countdown', async () => {
    const app = await makeApp();
    const spawn = await app.inject({
      method: 'POST',
      url: '/api/agents',
      payload: {
        name: 'cron-ish',
        trigger: 'scheduled',
        schedule: { mode: 'interval', every: 30, unit: 'minutes' },
      },
    });
    const id = (spawn.json().agents[0] as Agent).id;

    await act(app, id, 'wake');
    await until(() => agentOf(app, id).status === 'scheduled', 5000, 're-arm');

    expect(agentOf(app, id)).toMatchObject({ nextRunSec: 1800, progress: 0 });
    expect(eventsFor(app, id).some((e) => e.kind === 'schedule' && e.msg.includes('re-armed'))).toBe(
      true,
    );
  });
});

describe('operator control of a live run', () => {
  it('pause freezes emission, wake resumes the same run', async () => {
    const app = await makeApp({ config: { sim: { ...FAST, speed: 40 } } });
    await act(app, IDLE, 'wake');
    await until(() => agentOf(app, IDLE).progress > 0, 5000, 'progress');

    expect((await act(app, IDLE, 'pause')).json().agent.status).toBe('paused');
    const frozen = agentOf(app, IDLE).progress;
    // A paused run keeps its slot so it can be resumed in place.
    expect(app.ctx.orchestrator.activeRunCount()).toBe(1);
    await new Promise((r) => setTimeout(r, 120));
    expect(agentOf(app, IDLE).progress).toBe(frozen);

    expect((await act(app, IDLE, 'wake')).json().agent.status).toBe('active');
    await until(() => agentOf(app, IDLE).progress > frozen, 5000, 'progress after resume');
  });

  it('restart from unhealthy clears the error and starts a fresh run', async () => {
    const app = await makeApp();
    expect(agentOf(app, UNHEALTHY).error).toBe('rate limit exceeded (429)');

    const res = await act(app, UNHEALTHY, 'restart');
    expect(res.json().agent).toMatchObject({ status: 'active', error: null, progress: 0 });
    expect(app.ctx.orchestrator.activeRunCount()).toBe(1);

    const before = agentOf(app, UNHEALTHY).metrics.tasksDone;
    await until(() => agentOf(app, UNHEALTHY).status === 'idle', 5000, 'restarted run to finish');
    expect(agentOf(app, UNHEALTHY).metrics.tasksDone).toBe(before + 1);
  });

  it('kill tears the run down and marks it terminated by operator', async () => {
    const app = await makeApp({ config: { sim: { ...FAST, speed: 40 } } });
    await act(app, IDLE, 'wake');
    await until(() => agentOf(app, IDLE).progress > 0, 5000, 'progress');

    const res = await act(app, IDLE, 'kill');
    expect(res.json().agent).toMatchObject({ status: 'unhealthy', error: KILLED_BY_OPERATOR });
    expect(app.ctx.orchestrator.activeRunCount()).toBe(0);

    const settled = agentOf(app, IDLE).progress;
    await new Promise((r) => setTimeout(r, 120));
    expect(agentOf(app, IDLE)).toMatchObject({ progress: settled, status: 'unhealthy' });
  });

  it('stop ends the run without completion accounting', async () => {
    const app = await makeApp({ config: { sim: { ...FAST, speed: 40 } } });
    const before = agentOf(app, IDLE).metrics.tasksDone;
    await act(app, IDLE, 'wake');
    await until(() => agentOf(app, IDLE).progress > 0, 5000, 'progress');

    expect((await act(app, IDLE, 'stop')).json().agent.status).toBe('idle');
    await until(() => app.ctx.orchestrator.activeRunCount() === 0, 5000, 'run teardown');
    await new Promise((r) => setTimeout(r, 60));
    expect(agentOf(app, IDLE)).toMatchObject({ status: 'idle', metrics: { tasksDone: before } });
  });
});

describe('failures', () => {
  it('lands an induced sim failure in unhealthy with a taxonomy error', async () => {
    const app = await makeApp({ config: { sim: { ...FAST, failureRate: 1 } } });
    await act(app, IDLE, 'wake');
    await until(() => agentOf(app, IDLE).status === 'unhealthy', 5000, 'failure');

    const agent = agentOf(app, IDLE);
    expect(SIM_ERRORS).toContain(agent.error);
    expect(agent.metrics.tasksDone).toBe(310); // unchanged — the task never finished

    const errEvent = eventsFor(app, IDLE).find((e) => e.kind === 'error');
    expect(errEvent).toMatchObject({ lvl: 'err' });
    expect(errEvent?.msg).toContain(agent.error!);
    expect(logsOf(app, IDLE).some((m) => m === `✕ ${agent.error}`)).toBe(true);
  });

  it('boot recovery marks agents left active by a crash unhealthy', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nauarch-boot-'));
    const dbPath = path.join(dir, 'boot.db');
    try {
      const first = await buildApp({ dbPath, config: { sim: FAST } });
      seed(first.ctx.db);
      first.ctx.repos.agents.update(IDLE, { status: 'active', progress: 41 });
      await first.close();

      const second = await buildApp({ dbPath, config: { sim: FAST } });
      opened.push(second);
      const recovered = second.ctx.repos.agents.get(IDLE)!;
      expect(recovered).toMatchObject({ status: 'unhealthy', error: SERVER_RESTARTED_MID_RUN });
      // Every agent left active is recovered, including the seeded ones.
      expect(second.ctx.repos.agents.list({ status: 'active' })).toHaveLength(0);
      expect(
        second.ctx.repos.events
          .recent(50)
          .some((e) => e.kind === 'error' && e.msg.includes(SERVER_RESTARTED_MID_RUN)),
      ).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('concurrency cap', () => {
  it('runs at most N at once and drains the queue FIFO', async () => {
    const app = await makeApp({
      config: { maxConcurrentRuns: 2, sim: { ...FAST, speed: 40 } },
    });
    const spawn = await app.inject({
      method: 'POST',
      url: '/api/agents',
      payload: { name: 'crowd', count: 4, task: 'contend for a slot' },
    });
    const ids = (spawn.json().agents as Agent[]).map((a) => a.id);

    const bulk = await app.inject({
      method: 'POST',
      url: '/api/agents/actions',
      payload: { ids, action: 'wake' },
    });
    expect(bulk.json().results.every((r: { ok: boolean }) => r.ok)).toBe(true);

    expect(app.ctx.orchestrator.activeRunCount()).toBe(2);
    expect(app.ctx.orchestrator.queuedIds()).toEqual(ids.slice(2));
    expect(logsOf(app, ids[3]!).some((m) => m === '⧗ queued · position 2')).toBe(true);
    expect(eventsFor(app, ids[2]!).some((e) => e.msg === 'queued · position 1')).toBe(true);

    await until(
      () => ids.every((id) => agentOf(app, id).metrics.tasksDone === 1),
      10_000,
      'all four runs to finish',
    );
    expect(app.ctx.orchestrator.queuedIds()).toEqual([]);
    expect(app.ctx.orchestrator.activeRunCount()).toBe(0);
    expect(ids.every((id) => agentOf(app, id).status === 'idle')).toBe(true);
  });

  it('drops a queued agent that is paused before its slot opens', async () => {
    const app = await makeApp({
      config: { maxConcurrentRuns: 1, sim: { ...FAST, speed: 40 } },
    });
    const spawn = await app.inject({
      method: 'POST',
      url: '/api/agents',
      payload: { name: 'patient', count: 2, task: 'wait' },
    });
    const [first, second] = (spawn.json().agents as Agent[]).map((a) => a.id);

    await app.inject({
      method: 'POST',
      url: '/api/agents/actions',
      payload: { ids: [first, second], action: 'wake' },
    });
    expect(app.ctx.orchestrator.queuedIds()).toEqual([second]);

    expect((await act(app, second!, 'pause')).json().agent.status).toBe('paused');
    expect(app.ctx.orchestrator.queuedIds()).toEqual([]);

    await until(() => agentOf(app, first!).status === 'idle', 5000, 'first run to finish');
    await new Promise((r) => setTimeout(r, 60));
    expect(agentOf(app, second!)).toMatchObject({ status: 'paused', metrics: { tasksDone: 0 } });
  });
});

describe('runner resolution', () => {
  it('409s a wake it cannot acquire a runner for, leaving the agent untouched', async () => {
    // simOnly off and no real driver registered yet (WU-09 ships the first).
    const app = await makeApp({ config: { simOnly: false } });

    const res = await act(app, IDLE, 'wake');
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('SCAFFOLD_NOT_EXECUTABLE');
    expect(agentOf(app, IDLE).status).toBe('idle');
    expect(app.ctx.orchestrator.activeRunCount()).toBe(0);

    // Scaffolds the catalog does not claim as executable still simulate.
    const simulated = await act(app, 'AGT-1047', 'wake'); // custom-loop scaffold
    expect(simulated.statusCode).toBe(200);
    await until(() => agentOf(app, 'AGT-1047').status === 'idle', 5000, 'simulated run');
    expect(agentOf(app, 'AGT-1047').metrics.tasksDone).toBe(846);
  });

  it('routes a registered driver once one exists', async () => {
    const app = await makeApp({ config: { simOnly: false } });
    const started: string[] = [];
    app.ctx.runners.register('claude-code', {
      kind: 'fake',
      start(runCtx) {
        started.push(runCtx.agent.id);
        return {
          runId: runCtx.runId,
          events: (async function* () {
            yield { type: 'log', lvl: 'info', msg: 'hello from a real driver' } as const;
            yield { type: 'completed', tokensK: 3 } as const;
          })(),
          pause: async () => {},
          resume: async () => {},
          stop: async () => {},
          kill: async () => {},
        };
      },
    });

    expect((await act(app, IDLE, 'wake')).statusCode).toBe(200);
    await until(() => agentOf(app, IDLE).status === 'idle', 5000, 'fake driver run');
    expect(started).toEqual([IDLE]);
    expect(agentOf(app, IDLE).metrics.tasksDone).toBe(311);
    expect(logsOf(app, IDLE)).toContain('hello from a real driver');
  });
});
