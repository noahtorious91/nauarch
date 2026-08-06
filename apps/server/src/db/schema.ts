import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type {
  AgentMetrics,
  HarnessConfig,
  ScheduleSpec,
  ToolsMap,
} from '@nauarch/shared';

// JSON columns are typed here for ergonomics but are only trusted after
// passing through zod in the repo layer (see repos/*).

export const agents = sqliteTable('agents', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  profile: text('profile').notNull(),
  provider: text('provider').notNull(),
  model: text('model').notNull(),
  region: text('region').notNull(),
  status: text('status').notNull(),
  harness: text('harness', { mode: 'json' }).$type<HarnessConfig>().notNull(),
  trigger: text('trigger').notNull(),
  schedule: text('schedule', { mode: 'json' }).$type<ScheduleSpec>(),
  task: text('task'),
  progress: real('progress').notNull().default(0),
  elapsedSec: real('elapsed_sec').notNull().default(0),
  nextRunSec: real('next_run_sec'),
  idleForSec: real('idle_for_sec'),
  error: text('error'),
  claudeMd: text('claude_md').notNull(),
  tools: text('tools', { mode: 'json' }).$type<ToolsMap>().notNull(),
  temperature: real('temperature').notNull().default(0.5),
  memoryType: text('memory_type').notNull().default('stateless'),
  memoryContent: text('memory_content').notNull().default(''),
  memoryVersion: integer('memory_version').notNull().default(0),
  memorySizeKb: real('memory_size_kb').notNull().default(0),
  memoryUpdatedAt: text('memory_updated_at').notNull(),
  metrics: text('metrics', { mode: 'json' }).$type<AgentMetrics>().notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const agentLogs = sqliteTable(
  'agent_logs',
  {
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    t: text('t').notNull(),
    lvl: text('lvl').notNull(),
    msg: text('msg').notNull(),
  },
  (t) => [index('agent_logs_agent_idx').on(t.agentId, t.seq)],
);

// No FK on agentId: fleet events must survive agent removal.
export const fleetEvents = sqliteTable('fleet_events', {
  seq: integer('seq').primaryKey({ autoIncrement: true }),
  t: text('t').notNull(),
  agentId: text('agent_id').notNull(),
  agentName: text('agent_name').notNull(),
  kind: text('kind').notNull(),
  msg: text('msg').notNull(),
  lvl: text('lvl').notNull(),
});

// Append-only history; agents holds the current memory inline.
export const memoryVersions = sqliteTable(
  'memory_versions',
  {
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    content: text('content').notNull(),
    sizeKb: real('size_kb').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('memory_versions_agent_idx').on(t.agentId, t.version)],
);

export const meta = sqliteTable('meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
