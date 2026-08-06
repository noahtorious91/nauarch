import { beforeEach, describe, expect, it } from 'vitest';
import { PROFILE_PRESETS, profileToolsMap, type Agent } from '@nauarch/shared';
import { createDb, type Db } from '../db/client.js';
import { runMigrations } from '../db/migrate.js';
import { createRepos, type AgentCreateInput, type Repos } from './index.js';

function makeInput(overrides: Partial<AgentCreateInput> = {}): AgentCreateInput {
  return {
    name: 'code-reviewer-01',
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
    claudeMd: PROFILE_PRESETS.coding.claudeMd,
    tools: profileToolsMap('coding'),
    temperature: 0.5,
    memoryType: 'stateless',
    memory: { content: '', version: 0, sizeKb: 0, updatedAt: new Date().toISOString() },
    metrics: { tasksDone: 0, errRatePct: 0, tokensK: 0, latencyMs: 0, cpuPct: 0, uptimeHours: 0 },
    ...overrides,
  };
}

let db: Db;
let repos: Repos;

beforeEach(() => {
  db = createDb(':memory:');
  runMigrations(db);
  repos = createRepos(db);
});

describe('agents repo', () => {
  it('allocates monotonic AGT ids starting at 1042', () => {
    const a = repos.agents.create(makeInput());
    const b = repos.agents.create(makeInput({ name: 'pr-synth-02' }));
    expect(a.id).toBe('AGT-1042');
    expect(b.id).toBe('AGT-1043');
  });

  it('get returns the created agent unchanged', () => {
    const created = repos.agents.create(makeInput());
    expect(repos.agents.get(created.id)).toEqual(created);
    expect(repos.agents.get('AGT-9999')).toBeUndefined();
  });

  it('list filters by status and profile', () => {
    repos.agents.create(makeInput({ status: 'active', task: 'Reviewing PR #4821', progress: 10, elapsedSec: 5 }));
    repos.agents.create(makeInput({ name: 'research-scout-01', profile: 'research', tools: profileToolsMap('research'), claudeMd: PROFILE_PRESETS.research.claudeMd }));
    repos.agents.create(makeInput({ name: 'refactor-bot-03' }));

    expect(repos.agents.list()).toHaveLength(3);
    expect(repos.agents.list({ status: 'active' })).toHaveLength(1);
    expect(repos.agents.list({ profile: 'coding' })).toHaveLength(2);
    expect(repos.agents.list({ profile: 'coding', status: 'idle' })).toHaveLength(1);
  });

  it('update patches fields and bumps updatedAt', async () => {
    const created = repos.agents.create(makeInput());
    await new Promise((r) => setTimeout(r, 5));
    const updated = repos.agents.update(created.id, { task: 'Refactoring auth module', progress: 40 });
    expect(updated?.task).toBe('Refactoring auth module');
    expect(updated?.progress).toBe(40);
    expect(updated!.updatedAt > created.updatedAt).toBe(true);
    expect(repos.agents.update('AGT-9999', { progress: 1 })).toBeUndefined();
  });

  it('patchStatus sets status and error together', () => {
    const created = repos.agents.create(makeInput());
    const unhealthy = repos.agents.patchStatus(created.id, 'unhealthy', { error: 'tool timeout after 30s' });
    expect(unhealthy?.status).toBe('unhealthy');
    expect(unhealthy?.error).toBe('tool timeout after 30s');
    const restarted = repos.agents.patchStatus(created.id, 'active', { error: null });
    expect(restarted?.status).toBe('active');
    expect(restarted?.error).toBeNull();
  });

  it('remove deletes the agent and cascades logs + memory history', () => {
    const created = repos.agents.create(makeInput());
    repos.logs.append({ agentId: created.id, t: new Date().toISOString(), lvl: 'info', msg: 'hello' });
    repos.memory.checkpoint(created.id, 'note');
    expect(repos.agents.remove(created.id)).toBe(true);
    expect(repos.agents.get(created.id)).toBeUndefined();
    expect(repos.logs.tail(created.id, 10)).toHaveLength(0);
    expect(repos.memory.history(created.id)).toHaveLength(0);
    expect(repos.agents.remove(created.id)).toBe(false);
  });
});

describe('logs repo', () => {
  it('tail returns the last n entries in append order', () => {
    const agent = repos.agents.create(makeInput());
    const t = new Date().toISOString();
    for (let i = 1; i <= 5; i++) {
      repos.logs.append({ agentId: agent.id, t, lvl: 'info', msg: `line ${i}` });
    }
    const tail = repos.logs.tail(agent.id, 3);
    expect(tail.map((e) => e.msg)).toEqual(['line 3', 'line 4', 'line 5']);
  });

  it('tail is scoped per agent', () => {
    const a = repos.agents.create(makeInput());
    const b = repos.agents.create(makeInput({ name: 'pr-synth-02' }));
    const t = new Date().toISOString();
    repos.logs.append({ agentId: a.id, t, lvl: 'info', msg: 'from a' });
    repos.logs.append({ agentId: b.id, t, lvl: 'warn', msg: 'from b' });
    expect(repos.logs.tail(a.id, 10).map((e) => e.msg)).toEqual(['from a']);
  });
});

describe('events repo', () => {
  it('recent returns newest first, capped at n', () => {
    const agent = repos.agents.create(makeInput());
    const t = new Date().toISOString();
    for (let i = 1; i <= 4; i++) {
      repos.events.append({ t, agentId: agent.id, agentName: agent.name, kind: 'status', msg: `event ${i}`, lvl: 'info' });
    }
    const recent = repos.events.recent(2);
    expect(recent.map((e) => e.msg)).toEqual(['event 4', 'event 3']);
  });
});

describe('memory repo', () => {
  let agent: Agent;
  beforeEach(() => {
    agent = repos.agents.create(makeInput());
  });

  it('checkpoint increments version and grows history', () => {
    const v1 = repos.memory.checkpoint(agent.id, 'first note');
    const v2 = repos.memory.checkpoint(agent.id, 'first note\nsecond note');
    expect(v1?.version).toBe(1);
    expect(v2?.version).toBe(2);
    expect(v2!.sizeKb).toBeGreaterThan(0);

    const history = repos.memory.history(agent.id);
    expect(history.map((h) => h.version)).toEqual([1, 2]);
    expect(history[1]!.content).toBe('first note\nsecond note');

    const current = repos.agents.get(agent.id)!.memory;
    expect(current.version).toBe(2);
    expect(current.content).toBe('first note\nsecond note');
  });

  it('clear empties content but keeps versioning and history', () => {
    repos.memory.checkpoint(agent.id, 'something');
    const cleared = repos.memory.clear(agent.id);
    expect(cleared).toMatchObject({ version: 2, content: '', sizeKb: 0 });
    expect(repos.memory.history(agent.id)).toHaveLength(2);
  });

  it('supports handoff-shaped operations: clear source + replace target', () => {
    const target = repos.agents.create(makeInput({ name: 'pr-synth-02' }));
    repos.memory.checkpoint(agent.id, 'handoff payload');

    const sourceMemory = repos.agents.get(agent.id)!.memory;
    const cleared = repos.memory.clear(agent.id);
    const received = repos.memory.replace(target.id, sourceMemory.content);

    expect(cleared).toMatchObject({ version: 2, content: '' });
    expect(received).toMatchObject({ version: 1, content: 'handoff payload' });
    expect(repos.agents.get(target.id)!.memory.content).toBe('handoff payload');
    expect(repos.memory.history(agent.id)).toHaveLength(2);
    expect(repos.memory.history(target.id)).toHaveLength(1);
  });

  it('returns undefined for unknown agents', () => {
    expect(repos.memory.checkpoint('AGT-9999', 'x')).toBeUndefined();
    expect(repos.memory.clear('AGT-9999')).toBeUndefined();
  });
});
