// Server runtime configuration. Everything the orchestrator and drivers need
// to be tuned without touching code — tests override it in-process, dev/prod
// read it from the environment.

export interface SimConfig {
  /** Ticks per simulated second. 1 = real time; tests run at 100. */
  speed: number;
  /** Chance per tick that a run dies with a taxonomy error (prototype: 0.012). */
  failureRate: number;
  /** Chance per tick of a memory checkpoint (prototype: 0.035). */
  checkpointRate: number;
  /** Chance per tick of a streamed log line (prototype: 0.55). */
  logRate: number;
  /** Base seed; combined with the agent id so each agent's run is reproducible. */
  seed: number;
}

export interface ServerConfig {
  port: number;
  /** Max simultaneous runs; excess wakes queue FIFO. */
  maxConcurrentRuns: number;
  /** Route every scaffold to the simulated driver (dev default until WU-09). */
  simOnly: boolean;
  /** Root for per-agent run workspaces; drivers create their dir on demand. */
  workspaceRoot: string;
  sim: SimConfig;
}

const num = (raw: string | undefined, fallback: number): number => {
  const n = Number(raw);
  return raw !== undefined && Number.isFinite(n) ? n : fallback;
};

const bool = (raw: string | undefined, fallback: boolean): boolean =>
  raw === undefined ? fallback : raw !== '0' && raw.toLowerCase() !== 'false';

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    port: num(env.NAUARCH_PORT, 4177),
    maxConcurrentRuns: Math.max(1, num(env.NAUARCH_MAX_CONCURRENT_RUNS, 8)),
    // Defaults to true until WU-09 ships a real Claude Agent SDK driver.
    simOnly: bool(env.NAUARCH_SIM_ONLY, true),
    workspaceRoot: env.NAUARCH_WORKSPACE_ROOT ?? '.data/workspaces',
    sim: {
      speed: Math.max(1, num(env.NAUARCH_SIM_SPEED, 1)),
      failureRate: num(env.NAUARCH_SIM_FAILURE_RATE, 0.012),
      checkpointRate: num(env.NAUARCH_SIM_CHECKPOINT_RATE, 0.035),
      logRate: num(env.NAUARCH_SIM_LOG_RATE, 0.55),
      seed: num(env.NAUARCH_SIM_SEED, 1042),
    },
  };
}

/** Shallow-merge overrides over the environment config (tests, `buildApp`). */
export function resolveConfig(
  overrides: DeepPartial<ServerConfig> = {},
  env: NodeJS.ProcessEnv = process.env,
): ServerConfig {
  const base = loadConfig(env);
  return { ...base, ...overrides, sim: { ...base.sim, ...overrides.sim } };
}

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? Partial<T[K]> : T[K] };
