import { desc, eq } from 'drizzle-orm';
import { LogEntrySchema, type LogEntry } from '@nauarch/shared';
import type { Db } from '../db/client.js';
import { agentLogs } from '../db/schema.js';

export function createLogsRepo(db: Db) {
  return {
    append(entry: LogEntry): LogEntry {
      const parsed = LogEntrySchema.parse(entry);
      db.insert(agentLogs).values(parsed).run();
      return parsed;
    },

    /** Last `n` entries for an agent, oldest → newest. */
    tail(agentId: string, n: number): LogEntry[] {
      const rows = db
        .select()
        .from(agentLogs)
        .where(eq(agentLogs.agentId, agentId))
        .orderBy(desc(agentLogs.seq))
        .limit(n)
        .all();
      return rows.reverse().map((r) => LogEntrySchema.parse({ agentId: r.agentId, t: r.t, lvl: r.lvl, msg: r.msg }));
    },
  };
}

export type LogsRepo = ReturnType<typeof createLogsRepo>;
