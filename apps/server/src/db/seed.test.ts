import { beforeEach, describe, expect, it } from 'vitest';
import { AgentSchema, MEMORY_TYPE_KEYS } from '@nauarch/shared';
import { createDb, type Db } from './client.js';
import { runMigrations } from './migrate.js';
import { seed } from './seed.js';
import { createRepos } from '../repos/index.js';

let db: Db;

beforeEach(() => {
  db = createDb(':memory:');
  runMigrations(db);
});

describe('seed', () => {
  it('creates 12 agents with ids AGT-1042…AGT-1053', () => {
    const agents = seed(db);
    expect(agents).toHaveLength(12);
    expect(agents[0]!.id).toBe('AGT-1042');
    expect(agents.at(-1)!.id).toBe('AGT-1053');
  });

  it('is idempotent: re-seeding wipes and recreates the same ids', () => {
    seed(db);
    seed(db);
    const repos = createRepos(db);
    const agents = repos.agents.list();
    expect(agents).toHaveLength(12);
    expect(agents[0]!.id).toBe('AGT-1042');
    expect(agents.at(-1)!.id).toBe('AGT-1053');
  });

  it('covers all five statuses and all three profiles', () => {
    const agents = seed(db);
    const statuses = new Set(agents.map((a) => a.status));
    const profiles = new Set(agents.map((a) => a.profile));
    expect(statuses).toEqual(new Set(['active', 'scheduled', 'idle', 'unhealthy', 'paused']));
    expect(profiles).toEqual(new Set(['coding', 'research', 'support']));
  });

  it('every seeded agent round-trips through AgentSchema unchanged', () => {
    seed(db);
    const repos = createRepos(db);
    for (const agent of repos.agents.list()) {
      expect(AgentSchema.parse(agent)).toEqual(agent);
    }
  });

  it('seeds logs, memory history, and fleet events', () => {
    const agents = seed(db);
    const repos = createRepos(db);

    const withLogs = agents.filter((a) => repos.logs.tail(a.id, 40).length > 0);
    expect(withLogs).toHaveLength(12);

    const withMemory = agents.filter((a) => a.memory.version > 0);
    expect(withMemory.length).toBeGreaterThanOrEqual(8);
    for (const a of withMemory) {
      expect(repos.memory.history(a.id)).toHaveLength(1);
      expect(a.memory.content.length).toBeGreaterThan(0);
    }

    // active agents emit a status event, unhealthy agents an error event
    const events = repos.events.recent(60);
    expect(events.filter((e) => e.kind === 'status')).toHaveLength(3);
    expect(events.filter((e) => e.kind === 'error')).toHaveLength(2);
  });

  it('spreads all five memory substrates and varied temperatures', () => {
    const agents = seed(db);
    expect(new Set(agents.map((a) => a.memoryType))).toEqual(new Set(MEMORY_TYPE_KEYS));

    // A stateless agent holding persisted content would contradict itself.
    for (const a of agents.filter((a) => a.memoryType === 'stateless')) {
      expect(a.memory.content).toBe('');
      expect(a.memory.version).toBe(0);
    }

    const temps = agents.map((a) => a.temperature);
    expect(new Set(temps).size).toBeGreaterThan(1);
    for (const t of temps) {
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(1);
    }
  });

  it('scheduled agents carry a schedule and countdown', () => {
    const agents = seed(db);
    const scheduled = agents.filter((a) => a.status === 'scheduled');
    expect(scheduled.length).toBeGreaterThanOrEqual(2);
    for (const a of scheduled) {
      expect(a.schedule).not.toBeNull();
      expect(a.trigger).toBe('scheduled');
      expect(a.nextRunSec).toBeGreaterThan(0);
    }
    const modes = new Set(scheduled.map((a) => a.schedule!.mode));
    expect(modes).toEqual(new Set(['interval', 'cron']));
  });
});
