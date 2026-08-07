// Zod schemas for the domain model in specs/01-domain-model.md.
// All TS types are inferred from these schemas — never redefine them.

import { z } from 'zod';
import {
  AGENT_STATUS_KEYS,
  DEFAULT_MEMORY_TYPE,
  DEFAULT_TEMPERATURE,
  MEMORY_TYPE_KEYS,
  PROFILE_KEYS,
  PROFILE_PRESETS,
  PROVIDER_KEYS,
  REGIONS,
  SANDBOX_KEYS,
  SCAFFOLD_KEYS,
  TOOL_KEYS,
  profileToolsMap,
} from './catalogs.js';

const isoDateTime = z.iso.datetime();

export const ProfileSchema = z.enum(PROFILE_KEYS);
export type Profile = z.infer<typeof ProfileSchema>;

export const AgentStatusSchema = z.enum(AGENT_STATUS_KEYS);
export type AgentStatus = z.infer<typeof AgentStatusSchema>;

export const ProviderKeySchema = z.enum(PROVIDER_KEYS);
export const ScaffoldKeySchema = z.enum(SCAFFOLD_KEYS);
export const SandboxKeySchema = z.enum(SANDBOX_KEYS);
export const ToolKeySchema = z.enum(TOOL_KEYS);
export const RegionSchema = z.enum(REGIONS);
export const MemoryTypeKeySchema = z.enum(MEMORY_TYPE_KEYS);

/** Sampling temperature, 0–1 (specs/01-domain-model.md). */
export const TemperatureSchema = z.number().min(0).max(1);

export const TriggerSchema = z.enum(['ondemand', 'scheduled', 'continuous']);
export type Trigger = z.infer<typeof TriggerSchema>;

export const LogLevelSchema = z.enum(['info', 'ok', 'warn', 'err']);
export type LogLevel = z.infer<typeof LogLevelSchema>;

export const AgentIdSchema = z.string().regex(/^AGT-\d+$/);

// ---------------------------------------------------------------------------
// Schedule

/** 5-field cron expression (minute hour day-of-month month day-of-week). */
export const CronExprSchema = z
  .string()
  .trim()
  .regex(/^\S+(\s+\S+){4}$/, 'expected a 5-field cron expression');

export const ScheduleSpecSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('interval'),
    every: z.number().int().positive(),
    unit: z.enum(['minutes', 'hours', 'days']),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  }),
  z.object({
    mode: z.literal('cron'),
    expr: CronExprSchema,
  }),
]);
export type ScheduleSpec = z.infer<typeof ScheduleSpecSchema>;

// ---------------------------------------------------------------------------
// Agent components

export const HarnessConfigSchema = z.object({
  scaffold: ScaffoldKeySchema,
  sandbox: SandboxKeySchema,
});
export type HarnessConfig = z.infer<typeof HarnessConfigSchema>;

export const MemorySchema = z.object({
  content: z.string(),
  version: z.number().int().nonnegative(),
  sizeKb: z.number().nonnegative(),
  updatedAt: isoDateTime,
});
export type Memory = z.infer<typeof MemorySchema>;

export const AgentMetricsSchema = z.object({
  tasksDone: z.number().int().nonnegative(),
  errRatePct: z.number().nonnegative(),
  tokensK: z.number().nonnegative(),
  latencyMs: z.number().nonnegative(),
  cpuPct: z.number().min(0).max(100),
  uptimeHours: z.number().nonnegative(),
});
export type AgentMetrics = z.infer<typeof AgentMetricsSchema>;

export const ToolsMapSchema = z.partialRecord(ToolKeySchema, z.boolean());
export type ToolsMap = z.infer<typeof ToolsMapSchema>;

// ---------------------------------------------------------------------------
// Agent

export const AgentSchema = z.object({
  id: AgentIdSchema,
  name: z.string().min(1),
  profile: ProfileSchema,
  provider: ProviderKeySchema,
  model: z.string().min(1),
  region: RegionSchema,
  status: AgentStatusSchema,
  harness: HarnessConfigSchema,
  trigger: TriggerSchema,
  schedule: ScheduleSpecSchema.nullable(),
  task: z.string().nullable(),
  progress: z.number().min(0).max(100),
  elapsedSec: z.number().nonnegative(),
  nextRunSec: z.number().nonnegative().nullable(),
  idleForSec: z.number().nonnegative().nullable(),
  error: z.string().nullable(),
  claudeMd: z.string(),
  tools: ToolsMapSchema,
  temperature: TemperatureSchema,
  /** Memory *substrate* — how the agent recalls. Orthogonal to `memory`. */
  memoryType: MemoryTypeKeySchema,
  /** Memory *contents* — what it currently holds. */
  memory: MemorySchema,
  metrics: AgentMetricsSchema,
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type Agent = z.infer<typeof AgentSchema>;

/**
 * Everything the agent configurator may change on an existing agent (WU-15) —
 * the whole of its configuration, and nothing the runtime owns (`status`,
 * `progress`, `elapsedSec`, `error`, `metrics`, `memory` contents).
 *
 * A patch applies to the *next* run: a run already in flight keeps the
 * configuration it was started with.
 */
export const AgentConfigPatchSchema = AgentSchema.pick({
  name: true,
  task: true,
  profile: true,
  provider: true,
  model: true,
  region: true,
  harness: true,
  trigger: true,
  schedule: true,
  claudeMd: true,
  tools: true,
  temperature: true,
  memoryType: true,
}).partial();
export type AgentConfigPatch = z.infer<typeof AgentConfigPatchSchema>;

// ---------------------------------------------------------------------------
// Events & logs

export const LogEntrySchema = z.object({
  agentId: AgentIdSchema,
  t: isoDateTime,
  lvl: LogLevelSchema,
  msg: z.string(),
});
export type LogEntry = z.infer<typeof LogEntrySchema>;

export const FleetEventKindSchema = z.enum([
  'status',
  'action',
  'schedule',
  'memory',
  'error',
  'complete',
]);
export type FleetEventKind = z.infer<typeof FleetEventKindSchema>;

export const FleetEventSchema = z.object({
  t: isoDateTime,
  agentId: AgentIdSchema,
  agentName: z.string(),
  kind: FleetEventKindSchema,
  msg: z.string(),
  lvl: LogLevelSchema,
});
export type FleetEvent = z.infer<typeof FleetEventSchema>;

// ---------------------------------------------------------------------------
// Spawn draft (NEW AGENT modal) — defaults match prototype defaultDraft(),
// except sandbox: 'local-shell' (v1 executable default per specs/01-domain-model.md).

export const MemorySourceSchema = z.union([
  z.literal('fresh'),
  z.literal('import'),
  z.string().regex(/^clone:AGT-\d+$/),
]);
export type MemorySource = z.infer<typeof MemorySourceSchema>;

export const SpawnDraftSchema = z.object({
  name: z.string().default(''),
  profile: ProfileSchema.default('coding'),
  trigger: TriggerSchema.default('ondemand'),
  task: z.string().default(''),
  count: z.number().int().min(1).max(8).default(1),
  region: RegionSchema.default('us-east-1'),
  provider: ProviderKeySchema.default('anthropic'),
  model: z.string().min(1).default('claude-sonnet-4.6'),
  scaffold: ScaffoldKeySchema.default('claude-code'),
  sandbox: SandboxKeySchema.default('local-shell'),
  memorySource: MemorySourceSchema.default('fresh'),
  importedMemory: z.string().default(''),
  schedule: ScheduleSpecSchema.default({ mode: 'interval', every: 15, unit: 'minutes' }),
  claudeMd: z.string().default(PROFILE_PRESETS.coding.claudeMd),
  tools: ToolsMapSchema.default(profileToolsMap('coding')),
  temperature: TemperatureSchema.default(DEFAULT_TEMPERATURE),
  memoryType: MemoryTypeKeySchema.default(DEFAULT_MEMORY_TYPE),
});
export type SpawnDraft = z.infer<typeof SpawnDraftSchema>;
