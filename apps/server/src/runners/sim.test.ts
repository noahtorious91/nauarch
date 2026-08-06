import { describe, expect, it } from 'vitest';
import { PROFILE_PRESETS, profileToolsMap, type Agent } from '@nauarch/shared';
import type { SimConfig } from '../config.js';
import { createEnvCredentials } from './credentials.js';
import { SIM_ERRORS, createRng, createSimRunner, hashSeed } from './sim.js';
import type { RunContext, RunnerEvent } from './types.js';

const simConfig = (overrides: Partial<SimConfig> = {}): SimConfig => ({
  speed: 500,
  failureRate: 0,
  checkpointRate: 0.2,
  logRate: 0.55,
  seed: 7,
  ...overrides,
});

function makeAgent(overrides: Partial<Agent> = {}): Agent {
  const now = new Date().toISOString();
  return {
    id: 'AGT-1042',
    name: 'code-reviewer-01',
    profile: 'coding',
    provider: 'anthropic',
    model: 'claude-sonnet-4.6',
    region: 'us-east-1',
    status: 'active',
    harness: { scaffold: 'claude-code', sandbox: 'local-shell' },
    trigger: 'ondemand',
    schedule: null,
    task: 'Reviewing PR #4821',
    progress: 0,
    elapsedSec: 0,
    nextRunSec: null,
    idleForSec: null,
    error: null,
    claudeMd: PROFILE_PRESETS.coding.claudeMd,
    tools: profileToolsMap('coding'),
    temperature: 0.5,
    memoryType: 'stateless',
    memory: { content: '', version: 0, sizeKb: 0, updatedAt: now },
    metrics: { tasksDone: 0, errRatePct: 0, tokensK: 0, latencyMs: 400, cpuPct: 20, uptimeHours: 0 },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeContext(overrides: Partial<RunContext> = {}): RunContext {
  return {
    runId: 'AGT-1042-r1',
    agent: makeAgent(),
    task: 'Reviewing PR #4821',
    memory: '',
    workspaceDir: '.data/workspaces/AGT-1042',
    credentials: createEnvCredentials({}),
    seed: 1234,
    ...overrides,
  };
}

async function collect(events: AsyncIterable<RunnerEvent>): Promise<RunnerEvent[]> {
  const out: RunnerEvent[] = [];
  for await (const event of events) out.push(event);
  return out;
}

describe('createRng', () => {
  it('is deterministic per seed and differs across seeds', () => {
    const a = createRng(99);
    const b = createRng(99);
    const c = createRng(100);
    const draw = (rng: () => number) => [rng(), rng(), rng()];
    expect(draw(a)).toEqual(draw(b));
    expect(draw(createRng(99))).not.toEqual(draw(c));
    expect(hashSeed('AGT-1042')).not.toBe(hashSeed('AGT-1043'));
  });
});

describe('sim runner', () => {
  it('runs to completion with rising progress and a token count', async () => {
    const runner = createSimRunner(simConfig());
    const events = await collect(runner.start(makeContext()).events);

    const progress = events.filter((e) => e.type === 'progress');
    expect(progress.length).toBeGreaterThan(5);
    expect(progress.map((e) => e.progress)).toEqual([...progress.map((e) => e.progress)].sort((x, y) => x - y));
    expect(progress.at(-1)?.progress).toBe(100);
    expect(progress.at(-1)?.elapsedSec).toBe(progress.length);

    const completed = events.find((e) => e.type === 'completed');
    expect(completed).toBeDefined();
    expect(completed?.type === 'completed' && completed.tokensK).toBeGreaterThanOrEqual(8);
    expect(events.some((e) => e.type === 'failed')).toBe(false);
  });

  it('emits profile-appropriate log lines and memory checkpoints', async () => {
    const runner = createSimRunner(simConfig({ checkpointRate: 1 }));
    const events = await collect(runner.start(makeContext({ memory: 'existing note' })).events);

    const logs = events.filter((e) => e.type === 'log');
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.every((e) => e.lvl === 'info')).toBe(true);
    expect(logs.some((e) => e.msg === 'cloned octo/api@main' || e.msg === 'lint: 3 warnings')).toBe(true);

    const checkpoints = events.filter((e) => e.type === 'memory-checkpoint');
    expect(checkpoints.length).toBeGreaterThan(0);
    // Checkpoints append to the memory they started from and never shrink it.
    expect(checkpoints[0]?.type === 'memory-checkpoint' && checkpoints[0].content).toContain('existing note');
    const last = checkpoints.at(-1);
    expect(last?.type === 'memory-checkpoint' && last.content.length).toBeGreaterThan(
      'existing note'.length,
    );
  });

  it('fails with a taxonomy error when the failure rate fires', async () => {
    const runner = createSimRunner(simConfig({ failureRate: 1 }));
    const events = await collect(runner.start(makeContext()).events);

    const failed = events.find((e) => e.type === 'failed');
    expect(failed).toBeDefined();
    expect(SIM_ERRORS).toContain(failed?.type === 'failed' ? failed.error : '');
    expect(events.some((e) => e.type === 'completed')).toBe(false);
  });

  it('is reproducible for a given seed and diverges for another', async () => {
    const runner = createSimRunner(simConfig({ failureRate: 0.05 }));
    const run = async (seed: number) =>
      (await collect(runner.start(makeContext({ seed })).events)).map((e) => JSON.stringify(e));

    expect(await run(4242)).toEqual(await run(4242));
    expect(await run(4242)).not.toEqual(await run(99));
  });

  it('pause freezes emission until resume', async () => {
    const runner = createSimRunner(simConfig({ speed: 100 }));
    const handle = runner.start(makeContext());
    const seen: RunnerEvent[] = [];
    const pump = (async () => {
      for await (const event of handle.events) seen.push(event);
    })();

    await handle.pause();
    await new Promise((r) => setTimeout(r, 60));
    const frozenAt = seen.length;
    await new Promise((r) => setTimeout(r, 60));
    expect(seen.length).toBe(frozenAt);

    await handle.resume();
    await new Promise((r) => setTimeout(r, 60));
    expect(seen.length).toBeGreaterThan(frozenAt);

    await handle.kill();
    await pump;
  });

  it('stop and kill end the channel without a terminal event', async () => {
    const runner = createSimRunner(simConfig({ speed: 100 }));
    for (const how of ['stop', 'kill'] as const) {
      const handle = runner.start(makeContext());
      const collected = collect(handle.events);
      await new Promise((r) => setTimeout(r, 30));
      await handle[how]();
      const events = await collected;
      expect(events.some((e) => e.type === 'completed' || e.type === 'failed')).toBe(false);
    }
  });
});

describe('createEnvCredentials', () => {
  it('resolves per-provider env vars and returns undefined when unset', async () => {
    const creds = createEnvCredentials({ ANTHROPIC_API_KEY: 'sk-test', GEMINI_API_KEY: 'g-test' });
    await expect(creds.resolve('anthropic')).resolves.toBe('sk-test');
    // google falls through GOOGLE_API_KEY to GEMINI_API_KEY
    await expect(creds.resolve('google')).resolves.toBe('g-test');
    await expect(creds.resolve('openai')).resolves.toBeUndefined();
  });
});
