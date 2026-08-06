// The runner seam (spec wu-04). A driver knows how to execute one task and
// yields RunnerEvents; it never touches the database, the bus, or process.env.
// The orchestrator owns ALL persistence and event emission.

import type { Agent, LogLevel, ProviderKey } from '@nauarch/shared';

export type RunnerEvent =
  /** A line for the agent's log stream. */
  | { type: 'log'; lvl: LogLevel; msg: string }
  /** Absolute progress (0–100) and run duration so far. */
  | { type: 'progress'; progress: number; elapsedSec: number }
  /** Runner-written memory; the orchestrator versions it. */
  | { type: 'memory-checkpoint'; content: string }
  /** Absolute telemetry samples. Omitted fields are left untouched. */
  | { type: 'metrics'; cpuPct?: number; latencyMs?: number }
  /** Task finished. `tokensK` is this run's consumption, added to the total. */
  | { type: 'completed'; tokensK?: number; latencyMs?: number }
  /** Task died. `error` is the operator-facing string stored on the agent. */
  | { type: 'failed'; error: string };

/**
 * Provider credential lookup. Injected by the orchestrator so drivers never
 * read `process.env` — WU-11 swaps the env backing for the macOS Keychain
 * without any driver change.
 */
export interface CredentialsResolver {
  resolve(provider: ProviderKey): Promise<string | undefined>;
}

/** Everything a driver needs for one run. The agent snapshot is taken at start. */
export interface RunContext {
  runId: string;
  /** Snapshot at run start: claudeMd, tools, model, provider, harness, task. */
  agent: Agent;
  /** Task description for this run (`agent.task` at start). */
  task: string | null;
  /** Memory content at run start. */
  memory: string;
  /** Directory this run may use; drivers create it on demand. */
  workspaceDir: string;
  credentials: CredentialsResolver;
  /** Base seed for deterministic drivers. */
  seed: number;
}

export interface RunHandle {
  readonly runId: string;
  /** The single event channel; ends when the run finishes or is terminated. */
  events: AsyncIterable<RunnerEvent>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  /** Graceful: finish the current step, then end the channel. */
  stop(): Promise<void>;
  /** Forced: end immediately. */
  kill(): Promise<void>;
}

export interface AgentRunner {
  readonly kind: string; // 'sim' | 'claude-sdk' | …
  start(ctx: RunContext): RunHandle;
}
