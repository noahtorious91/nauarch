// Behavior layer shared by REST routes (and, from WU-04 on, the
// orchestrator): every mutation writes through repos, logs prototype-style
// lines, records fleet events, and publishes bus frames. Log/feed strings
// mirror prototype spawnAgents()/applyAction() verbatim.

import {
  KILLED_BY_OPERATOR,
  actionTransition,
  estimateNextRunSec,
  scheduleSummary,
  type Agent,
  type AgentAction,
  type AgentConfigPatch,
  type FleetEventKind,
  type LogLevel,
  type SpawnDraft,
} from '@nauarch/shared';
import type { Bus } from '../bus.js';
import { ApiError, agentNotFound } from '../http/errors.js';
import type { AgentPatch, Repos } from '../repos/index.js';
import { nowIso } from '../repos/util.js';
import type { RunnerRegistry } from '../runners/registry.js';
import { computeSummary } from './summary.js';

export interface Ctx {
  repos: Repos;
  bus: Bus;
  /** Present once the orchestrator is wired (WU-04); absent in unit tests. */
  runners?: RunnerRegistry;
}

/** Append a log line and push it to log subscribers. */
export function log(ctx: Ctx, agentId: string, lvl: LogLevel, msg: string): void {
  const entry = ctx.repos.logs.append({ agentId, t: nowIso(), lvl, msg });
  ctx.bus.emit('log', entry);
}

/** Record a fleet-feed event and broadcast it. */
export function feed(
  ctx: Ctx,
  agent: { id: string; name: string },
  kind: FleetEventKind,
  msg: string,
  lvl: LogLevel,
): void {
  const event = ctx.repos.events.append({
    t: nowIso(),
    agentId: agent.id,
    agentName: agent.name,
    kind,
    msg,
    lvl,
  });
  ctx.bus.emit('event', event);
}

export function publishAgent(ctx: Ctx, agent: Agent): void {
  ctx.bus.emit('agent-updated', agent);
}

export function publishSummary(ctx: Ctx): void {
  ctx.bus.emit('summary', computeSummary(ctx.repos));
}

// ---------------------------------------------------------------------------
// Spawn

const pad2 = (n: number) => String(n).padStart(2, '0');

export function spawnAgents(ctx: Ctx, draft: SpawnDraft): Agent[] {
  const base = draft.name.trim() || `${draft.profile}-agent`;
  const status =
    draft.trigger === 'continuous' ? 'active' : draft.trigger === 'scheduled' ? 'scheduled' : 'idle';
  const schedule = draft.trigger === 'scheduled' ? draft.schedule : null;
  const task = draft.task.trim() || null;
  const toolCount = Object.values(draft.tools).filter(Boolean).length;

  // memory source: fresh | import | clone:<agentId>
  let memoryContent = '';
  let memoryNote: string | null = null;
  if (draft.memorySource.startsWith('clone:')) {
    const sourceId = draft.memorySource.slice('clone:'.length);
    const source = ctx.repos.agents.get(sourceId);
    if (!source) {
      throw new ApiError('NOT_FOUND', 404, `memory clone source ${sourceId} not found`);
    }
    memoryContent = source.memory.content;
    memoryNote = `⇄ memory cloned from ${source.name}`;
  } else if (draft.memorySource === 'import' && draft.importedMemory.length > 0) {
    memoryContent = draft.importedMemory;
  }

  const created: Agent[] = [];
  for (let i = 1; i <= draft.count; i++) {
    let agent = ctx.repos.agents.create({
      name: draft.count > 1 ? `${base}-${pad2(i)}` : base,
      profile: draft.profile,
      provider: draft.provider,
      model: draft.model,
      region: draft.region,
      status,
      harness: { scaffold: draft.scaffold, sandbox: draft.sandbox },
      trigger: draft.trigger,
      schedule,
      task,
      progress: 0,
      elapsedSec: 0,
      nextRunSec: schedule ? estimateNextRunSec(schedule) : null,
      idleForSec: status === 'idle' ? 0 : null,
      error: null,
      claudeMd: draft.claudeMd,
      tools: draft.tools,
      temperature: draft.temperature,
      memoryType: draft.memoryType,
      memory: { content: '', version: 0, sizeKb: 0, updatedAt: nowIso() },
      metrics: { tasksDone: 0, errRatePct: 0, tokensK: 0, latencyMs: 0, cpuPct: 0, uptimeHours: 0 },
    });

    if (memoryContent.length > 0 || draft.memorySource.startsWith('clone:')) {
      const memory = ctx.repos.memory.replace(agent.id, memoryContent)!;
      if (draft.memorySource === 'import') {
        memoryNote = `⇧ memory imported (${memory.sizeKb}kb)`;
      }
      agent = ctx.repos.agents.get(agent.id)!;
    }

    log(ctx, agent.id, 'ok', `⊕ spawned by operator · ${toolCount} tools`);
    log(ctx, agent.id, 'info', `${draft.provider} · ${draft.model} · ${draft.region}`);
    log(ctx, agent.id, 'info', `${draft.scaffold} scaffold · ${draft.sandbox} sandbox`);
    if (memoryNote) log(ctx, agent.id, 'info', memoryNote);
    log(
      ctx,
      agent.id,
      'info',
      status === 'active'
        ? `▸ ${task ?? 'started'}`
        : status === 'scheduled'
          ? `⏱ scheduled · ${scheduleSummary(schedule!)}`
          : '○ idle · awaiting trigger',
    );
    feed(ctx, agent, 'action', `spawned · ${draft.provider} · ${draft.model}`, 'ok');
    publishAgent(ctx, agent);
    ctx.bus.emit('spawned', agent);
    created.push(agent);
  }
  publishSummary(ctx);
  return created;
}

// ---------------------------------------------------------------------------
// Configuration edits (WU-15)

/**
 * Apply a configurator patch. Field updates are literal; the one derived
 * consequence is arming: `trigger`/`schedule` decide whether an agent that is
 * not mid-run sits `idle` or `scheduled`, and what its countdown reads. Actual
 * firing belongs to the scheduler (WU-07) — this only keeps the stored state
 * honest, exactly as `spawnAgents` does at creation.
 */
export function updateConfig(ctx: Ctx, id: string, patch: AgentConfigPatch): Agent {
  const agent = ctx.repos.agents.get(id);
  if (!agent) throw agentNotFound(id);

  const effective: AgentPatch = { ...patch };
  if (patch.trigger !== undefined || patch.schedule !== undefined) {
    const trigger = patch.trigger ?? agent.trigger;
    const schedule = trigger === 'scheduled' ? (patch.schedule ?? agent.schedule) : null;
    effective.schedule = schedule;
    // Only an agent that is neither running nor held by the operator re-arms;
    // paused/unhealthy stay where the operator (or a failure) left them.
    if (agent.status === 'idle' || agent.status === 'scheduled') {
      effective.status = schedule ? 'scheduled' : 'idle';
      effective.nextRunSec = schedule ? estimateNextRunSec(schedule) : null;
      effective.idleForSec = schedule ? null : (agent.idleForSec ?? 0);
    }
  }

  const updated = ctx.repos.agents.update(id, effective)!;
  publishAgent(ctx, updated);
  if (effective.status && effective.status !== agent.status) publishSummary(ctx);
  return updated;
}

// ---------------------------------------------------------------------------
// Operator actions

interface ActionEffect {
  patch: AgentPatch;
  logLvl: LogLevel;
  logMsg: (agent: Agent) => string;
  feedMsg: string;
  feedLvl: LogLevel;
}

const ACTION_EFFECTS: Record<AgentAction, ActionEffect> = {
  wake: {
    patch: { status: 'active', progress: 0, elapsedSec: 0, nextRunSec: null, idleForSec: null },
    logLvl: 'info',
    logMsg: (a) => `▸ manual wake${a.task ? ` · ${a.task}` : ''}`,
    feedMsg: 'manual wake',
    feedLvl: 'info',
  },
  pause: {
    patch: { status: 'paused' },
    logLvl: 'warn',
    logMsg: () => '‖ paused by operator',
    feedMsg: 'paused',
    feedLvl: 'warn',
  },
  restart: {
    patch: {
      status: 'active',
      progress: 0,
      elapsedSec: 0,
      error: null,
      nextRunSec: null,
      idleForSec: null,
    },
    logLvl: 'info',
    logMsg: (a) => `↻ restarted${a.task ? ` · ${a.task}` : ''}`,
    feedMsg: 'restarted',
    feedLvl: 'info',
  },
  stop: {
    patch: { status: 'idle', progress: 0, elapsedSec: 0, idleForSec: 0 },
    logLvl: 'info',
    logMsg: () => '■ stopped → idle',
    feedMsg: 'stopped',
    feedLvl: 'info',
  },
  kill: {
    patch: { status: 'unhealthy', error: KILLED_BY_OPERATOR, nextRunSec: null, idleForSec: null },
    logLvl: 'err',
    logMsg: () => '✕ killed by operator',
    feedMsg: 'killed',
    feedLvl: 'err',
  },
};

export function applyAction(ctx: Ctx, id: string, action: AgentAction): Agent {
  const agent = ctx.repos.agents.get(id);
  if (!agent) throw agentNotFound(id);
  const next = actionTransition(agent.status, action);
  if (next === null) {
    throw new ApiError('INVALID_TRANSITION', 409, `cannot ${action} an agent that is ${agent.status}`, {
      status: agent.status,
      action,
    });
  }

  // A wake/restart must be able to acquire a runner before we commit the
  // status change — otherwise the agent would sit `active` with nothing behind
  // it (spec wu-04: unknown/unexecutable scaffolds → 409).
  if (action === 'wake' || action === 'restart') {
    const resolution = ctx.runners?.resolve(agent);
    if (resolution && !resolution.ok) {
      throw new ApiError(resolution.code, 409, resolution.message, {
        scaffold: agent.harness.scaffold,
        provider: agent.provider,
      });
    }
  }

  const effect = ACTION_EFFECTS[action];
  const updated = ctx.repos.agents.update(id, effect.patch)!;
  log(ctx, id, effect.logLvl, effect.logMsg(updated));
  feed(ctx, updated, 'action', effect.feedMsg, effect.feedLvl);
  ctx.bus.emit('action', { action, agent: updated });
  publishAgent(ctx, updated);
  publishSummary(ctx);
  return updated;
}

// ---------------------------------------------------------------------------
// Memory operations

export function importMemory(ctx: Ctx, id: string, content: string): Agent {
  const agent = ctx.repos.agents.get(id);
  if (!agent) throw agentNotFound(id);
  const memory = ctx.repos.memory.replace(id, content)!;
  log(ctx, id, 'ok', `⇧ memory imported (${memory.sizeKb}kb)`);
  feed(ctx, agent, 'memory', `memory imported (${memory.sizeKb}kb)`, 'info');
  const updated = ctx.repos.agents.get(id)!;
  publishAgent(ctx, updated);
  return updated;
}

export function clearMemory(ctx: Ctx, id: string): Agent {
  const agent = ctx.repos.agents.get(id);
  if (!agent) throw agentNotFound(id);
  ctx.repos.memory.clear(id);
  log(ctx, id, 'warn', '⊘ memory cleared');
  feed(ctx, agent, 'memory', 'memory cleared', 'warn');
  const updated = ctx.repos.agents.get(id)!;
  publishAgent(ctx, updated);
  return updated;
}

export function handoffMemory(ctx: Ctx, fromId: string, toId: string): { from: Agent; to: Agent } {
  const from = ctx.repos.agents.get(fromId);
  if (!from) throw agentNotFound(fromId);
  if (toId === fromId) {
    throw new ApiError('SELF_HANDOFF', 409, 'cannot hand memory off to the same agent');
  }
  const to = ctx.repos.agents.get(toId);
  if (!to) throw agentNotFound(toId);
  if (from.memory.content.length === 0) {
    throw new ApiError('EMPTY_MEMORY', 409, `${from.name} has no memory to hand off`);
  }

  const content = from.memory.content;
  ctx.repos.memory.clear(fromId);
  ctx.repos.memory.replace(toId, content);

  log(ctx, fromId, 'warn', `⇄ memory handed off → ${to.name}`);
  log(ctx, toId, 'ok', `⇄ memory received ← ${from.name}`);
  feed(ctx, from, 'memory', `memory handed off → ${to.name}`, 'warn');
  feed(ctx, to, 'memory', `memory received ← ${from.name}`, 'ok');

  const updatedFrom = ctx.repos.agents.get(fromId)!;
  const updatedTo = ctx.repos.agents.get(toId)!;
  publishAgent(ctx, updatedFrom);
  publishAgent(ctx, updatedTo);
  return { from: updatedFrom, to: updatedTo };
}
