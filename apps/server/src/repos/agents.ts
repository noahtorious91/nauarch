import { and, asc, eq, sql, type SQL } from 'drizzle-orm';
import {
  AgentSchema,
  type Agent,
  type AgentStatus,
  type Profile,
} from '@nauarch/shared';
import type { Db } from '../db/client.js';
import { agents, meta } from '../db/schema.js';
import { nowIso } from './util.js';

export const ID_COUNTER_KEY = 'agent_id_counter';
export const ID_COUNTER_START = 1042;

export type AgentCreateInput = Omit<Agent, 'id' | 'createdAt' | 'updatedAt'>;
export type AgentPatch = Partial<Omit<Agent, 'id' | 'createdAt' | 'updatedAt'>>;
export interface AgentListFilter {
  status?: AgentStatus;
  profile?: Profile;
}

type AgentRow = typeof agents.$inferSelect;

function rowToAgent(row: AgentRow): Agent {
  return AgentSchema.parse({
    id: row.id,
    name: row.name,
    profile: row.profile,
    provider: row.provider,
    model: row.model,
    region: row.region,
    status: row.status,
    harness: row.harness,
    trigger: row.trigger,
    schedule: row.schedule ?? null,
    task: row.task,
    progress: row.progress,
    elapsedSec: row.elapsedSec,
    nextRunSec: row.nextRunSec,
    idleForSec: row.idleForSec,
    error: row.error,
    claudeMd: row.claudeMd,
    tools: row.tools,
    temperature: row.temperature,
    memoryType: row.memoryType,
    memory: {
      content: row.memoryContent,
      version: row.memoryVersion,
      sizeKb: row.memorySizeKb,
      updatedAt: row.memoryUpdatedAt,
    },
    metrics: row.metrics,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

function agentToRow(a: Agent): typeof agents.$inferInsert {
  return {
    id: a.id,
    name: a.name,
    profile: a.profile,
    provider: a.provider,
    model: a.model,
    region: a.region,
    status: a.status,
    harness: a.harness,
    trigger: a.trigger,
    schedule: a.schedule,
    task: a.task,
    progress: a.progress,
    elapsedSec: a.elapsedSec,
    nextRunSec: a.nextRunSec,
    idleForSec: a.idleForSec,
    error: a.error,
    claudeMd: a.claudeMd,
    tools: a.tools,
    temperature: a.temperature,
    memoryType: a.memoryType,
    memoryContent: a.memory.content,
    memoryVersion: a.memory.version,
    memorySizeKb: a.memory.sizeKb,
    memoryUpdatedAt: a.memory.updatedAt,
    metrics: a.metrics,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}

const idNumeric = sql`CAST(substr(${agents.id}, 5) AS INTEGER)`;

export function createAgentsRepo(db: Db) {
  return {
    create(input: AgentCreateInput): Agent {
      return db.transaction((tx) => {
        const counter = tx.select().from(meta).where(eq(meta.key, ID_COUNTER_KEY)).get();
        const n = counter ? Number(counter.value) : ID_COUNTER_START;
        tx.insert(meta)
          .values({ key: ID_COUNTER_KEY, value: String(n + 1) })
          .onConflictDoUpdate({ target: meta.key, set: { value: String(n + 1) } })
          .run();
        const now = nowIso();
        const agent = AgentSchema.parse({ ...input, id: `AGT-${n}`, createdAt: now, updatedAt: now });
        tx.insert(agents).values(agentToRow(agent)).run();
        return agent;
      });
    },

    get(id: string): Agent | undefined {
      const row = db.select().from(agents).where(eq(agents.id, id)).get();
      return row ? rowToAgent(row) : undefined;
    },

    list(filter: AgentListFilter = {}): Agent[] {
      const conditions: SQL[] = [];
      if (filter.status) conditions.push(eq(agents.status, filter.status));
      if (filter.profile) conditions.push(eq(agents.profile, filter.profile));
      const rows = db
        .select()
        .from(agents)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(asc(idNumeric))
        .all();
      return rows.map(rowToAgent);
    },

    update(id: string, patch: AgentPatch): Agent | undefined {
      return db.transaction((tx) => {
        const row = tx.select().from(agents).where(eq(agents.id, id)).get();
        if (!row) return undefined;
        const merged = AgentSchema.parse({ ...rowToAgent(row), ...patch, updatedAt: nowIso() });
        tx.update(agents).set(agentToRow(merged)).where(eq(agents.id, id)).run();
        return merged;
      });
    },

    patchStatus(id: string, status: AgentStatus, extra: { error?: string | null } = {}): Agent | undefined {
      const patch: AgentPatch = { status };
      if (extra.error !== undefined) patch.error = extra.error;
      return this.update(id, patch);
    },

    remove(id: string): boolean {
      const result = db.delete(agents).where(eq(agents.id, id)).run();
      return result.changes > 0;
    },
  };
}

export type AgentsRepo = ReturnType<typeof createAgentsRepo>;
