// WS protocol frames + fleet summary (WU-03). Server pushes ServerFrame;
// clients send ClientFrame.

import { z } from 'zod';
import {
  AgentIdSchema,
  AgentSchema,
  AgentStatusSchema,
  FleetEventSchema,
  LogEntrySchema,
} from './domain.js';
import { AGENT_STATUS_KEYS, PROFILE_KEYS } from './catalogs.js';

const countRecord = <K extends string>(keys: readonly K[]) =>
  z.object(
    Object.fromEntries(keys.map((k) => [k, z.number().int().nonnegative()])) as Record<
      K,
      z.ZodNumber
    >,
  );

export const FleetSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  counts: countRecord(AGENT_STATUS_KEYS),
  profiles: countRecord(PROFILE_KEYS),
  /** Proportional segments for the rail health bar (statuses with count 0 omitted). */
  healthSegments: z.array(
    z.object({
      status: AgentStatusSchema,
      count: z.number().int().positive(),
      pct: z.number().min(0).max(100),
    }),
  ),
  /** Placeholder rollups until WU-10 (see wu-03 Decisions). */
  last24h: z.object({
    tasksCompleted: z.number().int().nonnegative(),
    errors: z.number().int().nonnegative(),
    spawns: z.number().int().nonnegative(),
    tokensK: z.number().nonnegative(),
  }),
});
export type FleetSummary = z.infer<typeof FleetSummarySchema>;

export const ServerFrameSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('agent-updated'), agent: AgentSchema }),
  z.object({ kind: z.literal('log'), entry: LogEntrySchema }),
  z.object({ kind: z.literal('event'), event: FleetEventSchema }),
  z.object({ kind: z.literal('summary'), summary: FleetSummarySchema }),
]);
export type ServerFrame = z.infer<typeof ServerFrameSchema>;

export const ClientFrameSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('subscribe-logs'), agentId: AgentIdSchema }),
  z.object({ kind: z.literal('unsubscribe-logs'), agentId: AgentIdSchema }),
]);
export type ClientFrame = z.infer<typeof ClientFrameSchema>;
