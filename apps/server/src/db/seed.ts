// Deterministic seed: 12 fixed agents across the three profiles and all five
// statuses, with names/tasks/log lines/memory snippets drawn verbatim from the
// prototype's data pools — but no randomness (spec wu-02 req 4).

import {
  PROFILE_PRESETS,
  profileToolsMap,
  type Agent,
  type AgentMetrics,
  type FleetEventKind,
  type LogLevel,
  type MemoryTypeKey,
  type Profile,
  type ScheduleSpec,
} from '@nauarch/shared';
import { eq } from 'drizzle-orm';
import type { Db } from './client.js';
import { agentLogs, agents, fleetEvents, memoryVersions, meta } from './schema.js';
import { createRepos, type AgentCreateInput } from '../repos/index.js';
import { ID_COUNTER_KEY, ID_COUNTER_START } from '../repos/agents.js';
import { nowIso } from '../repos/util.js';

const MEMORY_SNIPPETS: Record<Profile, string> = {
  coding:
    'repo uses pnpm, not npm\nCI requires signed commits\nstaging creds live in vault/staging\nprefers small PRs, under 200 lines',
  research:
    'user wants APA citations\nexclude paywalled sources\nprior brief: competitor pricing Q1\nflag anything post-2025 as recent',
  support:
    'VIP tier escalates to #tier2\nrefund policy: 14 days, no questions\nknown bug: SSO timeout on Safari',
};

interface SeedSpec {
  name: string;
  profile: Profile;
  provider: Agent['provider'];
  model: string;
  region: Agent['region'];
  status: Agent['status'];
  harness: Agent['harness'];
  trigger: Agent['trigger'];
  schedule?: ScheduleSpec;
  task: string;
  progress?: number;
  elapsedSec?: number;
  nextRunSec?: number;
  idleForSec?: number;
  error?: string;
  /** Substrate. `stateless` implies `withMemory: false` — asserted in tests. */
  memoryType: MemoryTypeKey;
  temperature: number;
  metrics: AgentMetrics;
  withMemory: boolean;
  logLines: string[];
}

const m = (
  tasksDone: number,
  errRatePct: number,
  tokensK: number,
  latencyMs: number,
  cpuPct: number,
  uptimeHours: number,
): AgentMetrics => ({ tasksDone, errRatePct, tokensK, latencyMs, cpuPct, uptimeHours });

const claudeLocal = { scaffold: 'claude-code', sandbox: 'local-shell' } as const;

const SEED_SPECS: SeedSpec[] = [
  {
    name: 'code-reviewer-01', profile: 'coding', provider: 'anthropic', model: 'claude-sonnet-4.6',
    region: 'us-east-1', status: 'active', harness: claudeLocal, trigger: 'ondemand',
    task: 'Reviewing PR #4821', progress: 62, elapsedSec: 180,
    memoryType: 'vector', temperature: 0.2,
    metrics: m(214, 1.2, 412, 320, 44, 36), withMemory: true,
    logLines: ['cloned octo/api@main', 'npm ci · 1284 pkgs', 'running 412 tests…', 'tests 408/412 pass', '▸ Reviewing PR #4821'],
  },
  {
    name: 'research-scout-01', profile: 'research', provider: 'anthropic', model: 'claude-opus-4.6',
    region: 'us-west-2', status: 'active', harness: claudeLocal, trigger: 'ondemand',
    task: 'Synthesizing 14 sources', progress: 38, elapsedSec: 260,
    memoryType: 'graph', temperature: 0.6,
    metrics: m(96, 0.8, 220, 540, 31, 18), withMemory: true,
    logLines: ['fetched 14 sources', 'parsed 220 claims', 'dedup → 180 unique', '▸ Synthesizing 14 sources'],
  },
  {
    name: 'support-triage-01', profile: 'support', provider: 'anthropic', model: 'claude-haiku-4.6',
    region: 'eu-west-1', status: 'active', harness: claudeLocal, trigger: 'ondemand',
    task: 'Triaging ticket #88213', progress: 81, elapsedSec: 95,
    memoryType: 'episodic', temperature: 0.3,
    metrics: m(523, 2.1, 130, 210, 22, 72), withMemory: true,
    logLines: ['classified → billing', 'confidence 0.92', 'drafted reply', '▸ Triaging ticket #88213'],
  },
  {
    name: 'pr-synth-02', profile: 'coding', provider: 'anthropic', model: 'claude-sonnet-4.6',
    region: 'us-east-1', status: 'scheduled', harness: claudeLocal, trigger: 'scheduled',
    schedule: { mode: 'interval', every: 15, unit: 'minutes' }, nextRunSec: 540,
    task: 'Generating API docs', memoryType: 'session', temperature: 0.25,
    metrics: m(88, 0.5, 96, 410, 12, 60), withMemory: true,
    logLines: ['diff +142 −38', 'pushed agent/fix-42', 'lint: 3 warnings'],
  },
  {
    name: 'web-crawler-02', profile: 'research', provider: 'openai', model: 'gpt-5.1',
    region: 'us-west-2', status: 'scheduled',
    harness: { scaffold: 'assistants-api', sandbox: 'container' }, trigger: 'scheduled',
    schedule: { mode: 'cron', expr: '0 9 * * *' }, nextRunSec: 3600,
    task: 'Crawling 38 competitor pages', memoryType: 'vector', temperature: 0.55,
    metrics: m(132, 1.9, 305, 620, 8, 88), withMemory: true,
    logLines: ['fetched 14 sources', 'embedding 1.2k chunks', 'cross-checking dates'],
  },
  {
    name: 'ticket-router-02', profile: 'support', provider: 'google', model: 'gemini-2.5-flash',
    region: 'eu-west-1', status: 'idle',
    harness: { scaffold: 'custom-loop', sandbox: 'container' }, trigger: 'ondemand',
    idleForSec: 1200, task: 'Routing escalation queue',
    memoryType: 'episodic', temperature: 0.35,
    metrics: m(845, 3.2, 180, 190, 6, 90), withMemory: true,
    logLines: ['routed to tier-2', 'linked KB-2281', 'SLA 38m remaining'],
  },
  {
    name: 'refactor-bot-03', profile: 'coding', provider: 'anthropic', model: 'claude-sonnet-4.6',
    region: 'us-east-1', status: 'idle', harness: claudeLocal, trigger: 'ondemand',
    idleForSec: 600, task: 'Refactoring auth module',
    memoryType: 'stateless', temperature: 0.15,
    metrics: m(310, 1.4, 260, 350, 9, 44), withMemory: false,
    logLines: ['applied patch auth.go', 'diff +142 −38', 'tests 408/412 pass'],
  },
  {
    name: 'doc-synth-03', profile: 'research', provider: 'openrouter', model: 'openrouter/auto',
    region: 'ap-south-1', status: 'unhealthy',
    harness: { scaffold: 'custom-loop', sandbox: 'container' }, trigger: 'ondemand',
    error: 'rate limit exceeded (429)', task: 'Extracting citations',
    memoryType: 'graph', temperature: 0.7,
    metrics: m(57, 4.8, 88, 1050, 3, 12), withMemory: false,
    logLines: ['parsed 220 claims', 'scoring relevance', '✕ rate limit exceeded (429)'],
  },
  {
    name: 'faq-responder-03', profile: 'support', provider: 'anthropic', model: 'claude-haiku-4.6',
    region: 'us-east-1', status: 'paused', harness: claudeLocal, trigger: 'ondemand',
    task: 'Tagging inbox backlog', memoryType: 'session', temperature: 0.4,
    metrics: m(402, 2.7, 105, 240, 0, 55), withMemory: true,
    logLines: ['classified → billing', 'sentiment: negative'],
  },
  {
    name: 'test-writer-04', profile: 'coding', provider: 'minimax', model: 'minimax-m2',
    region: 'us-west-2', status: 'idle',
    harness: { scaffold: 'custom-loop', sandbox: 'local-shell' }, trigger: 'ondemand',
    idleForSec: 2400, task: 'Running test suite (412)',
    memoryType: 'session', temperature: 0.1,
    metrics: m(126, 0.9, 140, 380, 4, 21), withMemory: true,
    logLines: ['running 412 tests…', 'tests 408/412 pass'],
  },
  {
    name: 'citation-chk-04', profile: 'research', provider: 'anthropic', model: 'claude-opus-4.6',
    region: 'eu-west-1', status: 'unhealthy', harness: claudeLocal, trigger: 'ondemand',
    error: 'tool timeout after 30s', task: 'Fact-checking draft v3',
    memoryType: 'vector', temperature: 0.45,
    metrics: m(73, 3.9, 190, 880, 2, 9), withMemory: true,
    logLines: ['cross-checking dates', '✕ tool timeout after 30s'],
  },
  {
    name: 'sentiment-w-04', profile: 'support', provider: 'selfhosted', model: 'llama-3.1-70b · vLLM',
    region: 'ap-south-1', status: 'paused',
    harness: { scaffold: 'custom-loop', sandbox: 'local-shell' }, trigger: 'ondemand',
    task: 'Sentiment on 220 tickets', memoryType: 'stateless', temperature: 0.65,
    metrics: m(268, 1.1, 76, 450, 0, 30), withMemory: false,
    logLines: ['sentiment: negative', 'Summarizing CSAT survey'],
  },
];

/** Wipes and recreates all seed data. Idempotent. */
export function seed(db: Db): Agent[] {
  const repos = createRepos(db);

  db.delete(agentLogs).run();
  db.delete(memoryVersions).run();
  db.delete(fleetEvents).run();
  db.delete(agents).run();
  db.delete(meta).where(eq(meta.key, ID_COUNTER_KEY)).run();
  db.insert(meta).values({ key: ID_COUNTER_KEY, value: String(ID_COUNTER_START) }).run();

  const created: Agent[] = [];
  for (const spec of SEED_SPECS) {
    const input: AgentCreateInput = {
      name: spec.name,
      profile: spec.profile,
      provider: spec.provider,
      model: spec.model,
      region: spec.region,
      status: spec.status,
      harness: spec.harness,
      trigger: spec.trigger,
      schedule: spec.schedule ?? null,
      task: spec.task,
      progress: spec.progress ?? 0,
      elapsedSec: spec.elapsedSec ?? 0,
      nextRunSec: spec.nextRunSec ?? null,
      idleForSec: spec.idleForSec ?? null,
      error: spec.error ?? null,
      claudeMd: PROFILE_PRESETS[spec.profile].claudeMd,
      tools: profileToolsMap(spec.profile),
      temperature: spec.temperature,
      memoryType: spec.memoryType,
      memory: { content: '', version: 0, sizeKb: 0, updatedAt: nowIso() },
      metrics: spec.metrics,
    };
    let agent = repos.agents.create(input);

    if (spec.withMemory) {
      repos.memory.checkpoint(agent.id, MEMORY_SNIPPETS[spec.profile]);
      agent = repos.agents.get(agent.id)!;
    }

    for (const msg of spec.logLines) {
      const lvl: LogLevel = msg.startsWith('✕') ? 'err' : 'info';
      repos.logs.append({ agentId: agent.id, t: nowIso(), lvl, msg });
    }

    const feed: { kind: FleetEventKind; msg: string; lvl: LogLevel } | null =
      spec.status === 'active'
        ? { kind: 'status', msg: `running · ${spec.task}`, lvl: 'info' }
        : spec.status === 'unhealthy'
          ? { kind: 'error', msg: spec.error ?? 'unhealthy', lvl: 'err' }
          : null;
    if (feed) {
      repos.events.append({ t: nowIso(), agentId: agent.id, agentName: agent.name, ...feed });
    }

    created.push(agent);
  }
  return created;
}
