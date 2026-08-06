// The orchestrator supervises every run: it acquires a driver, pumps the
// driver's RunnerEvents into the database and the bus, applies the agent state
// machine when a run ends, and enforces the concurrency cap.
//
// Design rule (spec wu-04): this file owns ALL persistence and event emission.
// Drivers only yield events.

import path from 'node:path';
import {
  SERVER_RESTARTED_MID_RUN,
  estimateNextRunSec,
  scheduleSummary,
  type Agent,
} from '@nauarch/shared';
import type { Bus } from './bus.js';
import type { ServerConfig } from './config.js';
import type { Repos } from './repos/index.js';
import { createEnvCredentials } from './runners/credentials.js';
import type { RunnerRegistry } from './runners/registry.js';
import { hashSeed } from './runners/sim.js';
import type { CredentialsResolver, RunHandle, RunnerEvent } from './runners/types.js';
import { feed, log, publishAgent, publishSummary, type Ctx } from './services/agents.js';

/** Why a run is being started — controls whether we log a start line. */
type StartReason = 'action' | 'queued' | 'chained' | 'spawn';

interface ActiveRun {
  agentId: string;
  runId: string;
  handle: RunHandle;
  /** Set by stop/kill: drain remaining events without applying them. */
  terminated: boolean;
  paused: boolean;
  pump: Promise<void>;
}

export interface Orchestrator {
  /** Recover crashed runs, then subscribe to the action bus. */
  start(): void;
  /** Kill every live run and unsubscribe. */
  stop(): Promise<void>;
  activeRunCount(): number;
  queuedIds(): string[];
}

export interface OrchestratorDeps {
  repos: Repos;
  bus: Bus;
  config: ServerConfig;
  registry: RunnerRegistry;
  credentials?: CredentialsResolver;
}

export function createOrchestrator(deps: OrchestratorDeps): Orchestrator {
  const { repos, bus, config, registry } = deps;
  const credentials = deps.credentials ?? createEnvCredentials();
  const ctx: Ctx = { repos, bus, runners: registry };

  const runs = new Map<string, ActiveRun>();
  const queue: string[] = [];
  let unsubscribers: (() => void)[] = [];
  let runSeq = 0;
  let stopped = false;

  // -------------------------------------------------------------------------
  // Status writes

  function markUnhealthy(agent: Agent, error: string): void {
    const updated = repos.agents.update(agent.id, {
      status: 'unhealthy',
      error,
      nextRunSec: null,
      idleForSec: null,
    });
    if (!updated) return;
    log(ctx, agent.id, 'err', `✕ ${error}`);
    feed(ctx, updated, 'error', `error · ${error}`, 'err');
    publishAgent(ctx, updated);
    publishSummary(ctx);
  }

  // -------------------------------------------------------------------------
  // Run lifecycle

  function startRun(agent: Agent, reason: StartReason): void {
    const resolution = registry.resolve(agent);
    if (!resolution.ok) {
      markUnhealthy(agent, resolution.message);
      return;
    }

    runSeq += 1;
    const runId = `${agent.id}-r${runSeq}`;
    const handle = resolution.runner.start({
      runId,
      agent,
      task: agent.task,
      memory: agent.memory.content,
      workspaceDir: path.join(config.workspaceRoot, agent.id),
      credentials,
      seed: (hashSeed(agent.id) ^ (config.sim.seed + runSeq)) >>> 0,
    });

    const run: ActiveRun = { agentId: agent.id, runId, handle, terminated: false, paused: false, pump: Promise.resolve() };
    runs.set(agent.id, run);
    if (reason !== 'action') {
      log(ctx, agent.id, 'info', `▸ run started${agent.task ? ` · ${agent.task}` : ''}`);
    }
    run.pump = pump(run);
  }

  async function pump(run: ActiveRun): Promise<void> {
    try {
      for await (const event of run.handle.events) {
        if (run.terminated || stopped) continue; // drain without applying
        applyEvent(run, event);
      }
    } catch (err) {
      const agent = repos.agents.get(run.agentId);
      if (agent && !run.terminated) {
        markUnhealthy(agent, `runner crashed · ${(err as Error).message}`);
      }
    } finally {
      finalize(run);
    }
  }

  function finalize(run: ActiveRun): void {
    if (runs.get(run.agentId) === run) runs.delete(run.agentId);
    drainQueue();
  }

  // -------------------------------------------------------------------------
  // Event application — the only place run output reaches the database

  function applyEvent(run: ActiveRun, event: RunnerEvent): void {
    const agent = repos.agents.get(run.agentId);
    if (!agent) {
      run.terminated = true;
      void run.handle.kill();
      return;
    }

    switch (event.type) {
      case 'log':
        log(ctx, agent.id, event.lvl, event.msg);
        return;

      case 'progress': {
        const updated = repos.agents.update(agent.id, {
          progress: Math.round(Math.min(100, Math.max(0, event.progress)) * 10) / 10,
          elapsedSec: Math.round(event.elapsedSec),
        });
        if (updated) publishAgent(ctx, updated);
        return;
      }

      case 'metrics': {
        const updated = repos.agents.update(agent.id, {
          metrics: {
            ...agent.metrics,
            cpuPct: event.cpuPct ?? agent.metrics.cpuPct,
            latencyMs: event.latencyMs ?? agent.metrics.latencyMs,
          },
        });
        if (updated) publishAgent(ctx, updated);
        return;
      }

      case 'memory-checkpoint': {
        const memory = repos.memory.checkpoint(agent.id, event.content);
        if (!memory) return;
        log(ctx, agent.id, 'info', `💾 memory checkpoint saved (${memory.sizeKb}kb)`);
        const updated = repos.agents.get(agent.id);
        if (updated) publishAgent(ctx, updated);
        return;
      }

      case 'completed': {
        run.terminated = true;
        const withMetrics = repos.agents.update(agent.id, {
          progress: 100,
          metrics: {
            ...agent.metrics,
            tasksDone: agent.metrics.tasksDone + 1,
            tokensK: agent.metrics.tokensK + (event.tokensK ?? 0),
            latencyMs: event.latencyMs ?? agent.metrics.latencyMs,
          },
        })!;
        log(ctx, agent.id, 'ok', `✓ complete${agent.task ? ` · ${agent.task}` : ''}`);
        feed(ctx, withMetrics, 'complete', `completed${agent.task ? ` · ${agent.task}` : ''}`, 'ok');
        applyPostRun(withMetrics);
        return;
      }

      case 'failed':
        run.terminated = true;
        markUnhealthy(agent, event.error);
        return;
    }
  }

  /** Where the agent lands once a run completes — driven by its trigger. */
  function applyPostRun(agent: Agent): void {
    if (agent.trigger === 'continuous') {
      const updated = repos.agents.update(agent.id, {
        status: 'active',
        progress: 0,
        elapsedSec: 0,
        idleForSec: null,
        nextRunSec: null,
      })!;
      publishAgent(ctx, updated);
      publishSummary(ctx);
      // The finished run still occupies its slot until the pump unwinds, so
      // queue the next one and let drainQueue start it.
      enqueue(updated, 'chained');
      return;
    }

    if (agent.trigger === 'scheduled' && agent.schedule) {
      // Placeholder countdown until WU-07 evaluates schedules for real.
      const updated = repos.agents.update(agent.id, {
        status: 'scheduled',
        progress: 0,
        elapsedSec: 0,
        idleForSec: null,
        nextRunSec: estimateNextRunSec(agent.schedule),
      })!;
      log(ctx, agent.id, 'info', `⏱ re-armed · ${scheduleSummary(agent.schedule)}`);
      feed(ctx, updated, 'schedule', `re-armed · ${scheduleSummary(agent.schedule)}`, 'info');
      publishAgent(ctx, updated);
      publishSummary(ctx);
      return;
    }

    const updated = repos.agents.update(agent.id, {
      status: 'idle',
      progress: 0,
      elapsedSec: 0,
      idleForSec: 0,
      nextRunSec: null,
    })!;
    log(ctx, agent.id, 'info', '○ idle · awaiting trigger');
    publishAgent(ctx, updated);
    publishSummary(ctx);
  }

  // -------------------------------------------------------------------------
  // Concurrency cap

  function requestRun(agent: Agent, reason: StartReason): void {
    if (stopped || runs.has(agent.id)) return;
    if (runs.size >= config.maxConcurrentRuns) {
      enqueue(agent, reason);
      return;
    }
    startRun(agent, reason);
  }

  function enqueue(agent: Agent, reason: StartReason): void {
    if (queue.includes(agent.id)) return;
    queue.push(agent.id);
    const position = queue.length;
    log(ctx, agent.id, 'info', `⧗ queued · position ${position}`);
    if (reason !== 'chained') {
      feed(ctx, agent, 'status', `queued · position ${position}`, 'info');
    }
  }

  function dequeue(agentId: string): void {
    const at = queue.indexOf(agentId);
    if (at >= 0) queue.splice(at, 1);
  }

  function drainQueue(): void {
    while (!stopped && runs.size < config.maxConcurrentRuns && queue.length > 0) {
      const agentId = queue.shift() as string;
      const agent = repos.agents.get(agentId);
      // Paused, stopped, killed or deleted while it waited — drop it.
      if (!agent || agent.status !== 'active') continue;
      startRun(agent, 'queued');
    }
  }

  // -------------------------------------------------------------------------
  // Operator actions

  function onAction({ action, agent }: { action: import('@nauarch/shared').AgentAction; agent: Agent }): void {
    const run = runs.get(agent.id);
    switch (action) {
      case 'wake':
        if (run) {
          if (run.paused) {
            run.paused = false;
            void run.handle.resume();
          }
          return;
        }
        requestRun(agent, 'action');
        return;

      case 'restart':
        if (run) terminate(run); // a restart is always a fresh run
        dequeue(agent.id);
        requestRun(agent, 'action');
        return;

      case 'pause':
        dequeue(agent.id);
        if (run) {
          run.paused = true;
          void run.handle.pause();
        }
        return;

      case 'stop':
        dequeue(agent.id);
        if (run) {
          run.terminated = true;
          void run.handle.stop();
        }
        return;

      case 'kill':
        dequeue(agent.id);
        if (run) terminate(run);
        return;
    }
  }

  function terminate(run: ActiveRun): void {
    run.terminated = true;
    runs.delete(run.agentId);
    void run.handle.kill();
  }

  // -------------------------------------------------------------------------
  // Boot recovery

  function recoverCrashedRuns(): void {
    for (const agent of repos.agents.list({ status: 'active' })) {
      markUnhealthy(agent, SERVER_RESTARTED_MID_RUN);
    }
  }

  return {
    start() {
      stopped = false;
      recoverCrashedRuns();
      unsubscribers = [
        bus.on('action', onAction),
        bus.on('spawned', (agent) => {
          if (agent.status === 'active') requestRun(agent, 'spawn');
        }),
      ];
    },

    async stop() {
      stopped = true;
      for (const off of unsubscribers) off();
      unsubscribers = [];
      queue.length = 0;
      const pending = [...runs.values()];
      runs.clear();
      for (const run of pending) {
        run.terminated = true;
        await run.handle.kill();
      }
      await Promise.allSettled(pending.map((r) => r.pump));
    },

    activeRunCount() {
      return runs.size;
    },

    queuedIds() {
      return [...queue];
    },
  };
}
