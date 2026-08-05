import { desc } from 'drizzle-orm';
import { FleetEventSchema, type FleetEvent } from '@nauarch/shared';
import type { Db } from '../db/client.js';
import { fleetEvents } from '../db/schema.js';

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
      return rows.map((r) =>
        FleetEventSchema.parse({
          t: r.t,
          agentId: r.agentId,
          agentName: r.agentName,
          kind: r.kind,
          msg: r.msg,
          lvl: r.lvl,
        }),
      );
    },
  };
}

export type EventsRepo = ReturnType<typeof createEventsRepo>;
