import { asc, eq } from 'drizzle-orm';
import { MemorySchema, type Memory } from '@nauarch/shared';
import type { Db } from '../db/client.js';
import { agents, memoryVersions } from '../db/schema.js';
import { nowIso, sizeKbOf } from './util.js';

// All writes are versioned: the agents row holds current memory inline and
// memory_versions is the append-only history.
export function createMemoryRepo(db: Db) {
  function write(agentId: string, content: string): Memory | undefined {
    return db.transaction((tx) => {
      const row = tx
        .select({ version: agents.memoryVersion })
        .from(agents)
        .where(eq(agents.id, agentId))
        .get();
      if (!row) return undefined;
      const memory = MemorySchema.parse({
        content,
        version: row.version + 1,
        sizeKb: sizeKbOf(content),
        updatedAt: nowIso(),
      });
      tx.update(agents)
        .set({
          memoryContent: memory.content,
          memoryVersion: memory.version,
          memorySizeKb: memory.sizeKb,
          memoryUpdatedAt: memory.updatedAt,
          updatedAt: memory.updatedAt,
        })
        .where(eq(agents.id, agentId))
        .run();
      tx.insert(memoryVersions)
        .values({
          agentId,
          version: memory.version,
          content: memory.content,
          sizeKb: memory.sizeKb,
          updatedAt: memory.updatedAt,
        })
        .run();
      return memory;
    });
  }

  return {
    /** Runner checkpoint during an active run. */
    checkpoint(agentId: string, content: string): Memory | undefined {
      return write(agentId, content);
    },

    /** Replace content wholesale (import). */
    replace(agentId: string, content: string): Memory | undefined {
      return write(agentId, content);
    },

    clear(agentId: string): Memory | undefined {
      return write(agentId, '');
    },

    /** Full version history for an agent, ascending by version. */
    history(agentId: string): Memory[] {
      const rows = db
        .select()
        .from(memoryVersions)
        .where(eq(memoryVersions.agentId, agentId))
        .orderBy(asc(memoryVersions.version))
        .all();
      return rows.map((r) =>
        MemorySchema.parse({
          content: r.content,
          version: r.version,
          sizeKb: r.sizeKb,
          updatedAt: r.updatedAt,
        }),
      );
    },
  };
}

export type MemoryRepo = ReturnType<typeof createMemoryRepo>;
