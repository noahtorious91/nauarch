import type { Db } from '../db/client.js';
import { createAgentsRepo } from './agents.js';
import { createEventsRepo } from './events.js';
import { createLogsRepo } from './logs.js';
import { createMemoryRepo } from './memory.js';

export function createRepos(db: Db) {
  return {
    agents: createAgentsRepo(db),
    logs: createLogsRepo(db),
    events: createEventsRepo(db),
    memory: createMemoryRepo(db),
  };
}

export type Repos = ReturnType<typeof createRepos>;

export type { AgentCreateInput, AgentPatch, AgentListFilter } from './agents.js';
