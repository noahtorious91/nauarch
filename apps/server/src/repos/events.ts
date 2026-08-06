import { desc, gte } from 'drizzle-orm';
import { FleetEventSchema, type FleetEvent } from '@nauarch/shared';
import type { Db } from '../db/client.js';
import { fleetEvents } from '../db/schema.js';

function rowToEvent(r: typeof fleetEvents.$inferSelect): FleetEvent {
  return FleetEventSchema.parse({
    t: r.t,
    agentId: r.agentId,
    agentName: r.agentName,
    kind: r.kind,
    msg: r.msg,
    lvl: r.lvl,
  });
}

export function createEventsRepo(db: Db) {
  return {
    append(event: FleetEvent): FleetEvent {
      const parsed = FleetEventSchema.parse(event);
      db.insert(fleetEvents).values(parsed).run();
      return parsed;
    },

    /** Latest `n` fleet events, newest first. */
    recent(n: number): FleetEvent[] {
      const rows = db.select().from(fleetEvents).orderBy(desc(fleetEvents.seq)).limit(n).all();
      return rows.map(rowToEvent);
    },

    /** Events at or after an ISO timestamp, newest first. */
    since(t: string): FleetEvent[] {
      const rows = db
        .select()
        .from(fleetEvents)
        .where(gte(fleetEvents.t, t))
        .orderBy(desc(fleetEvents.seq))
        .all();
      return rows.map(rowToEvent);
    },
  };
}

export type EventsRepo = ReturnType<typeof createEventsRepo>;
