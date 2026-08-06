// Scaffold → driver resolution. Which scaffolds and providers can execute for
// real is catalog data (EXECUTABLE_SCAFFOLDS / EXECUTABLE_PROVIDERS in
// packages/shared), never a hardcoded list here — WU-09 registers the
// claude-code driver and WU-12/13 extend the catalog, both without editing
// this file's logic.

import {
  EXECUTABLE_PROVIDERS,
  EXECUTABLE_SCAFFOLDS,
  SCAFFOLD_KEYS,
  type Agent,
  type ScaffoldKey,
} from '@nauarch/shared';
import type { ServerConfig } from '../config.js';
import { createSimRunner } from './sim.js';
import type { AgentRunner } from './types.js';

export type RunnerResolution =
  | { ok: true; runner: AgentRunner }
  | { ok: false; code: 'SCAFFOLD_NOT_EXECUTABLE' | 'PROVIDER_NOT_EXECUTABLE'; message: string };

export interface RunnerRegistry {
  /** Register a real driver for a scaffold (WU-09, WU-12). */
  register(scaffold: ScaffoldKey, runner: AgentRunner): void;
  /** Driver for this agent, or the reason it cannot run. */
  resolve(agent: Agent): RunnerResolution;
  readonly sim: AgentRunner;
}

const isKnownScaffold = (key: string): key is ScaffoldKey =>
  (SCAFFOLD_KEYS as readonly string[]).includes(key);

export function createRunnerRegistry(config: ServerConfig): RunnerRegistry {
  const sim = createSimRunner(config.sim);
  const drivers = new Map<ScaffoldKey, AgentRunner>();

  return {
    sim,

    register(scaffold, runner) {
      drivers.set(scaffold, runner);
    },

    resolve(agent) {
      const { scaffold } = agent.harness;

      // Dev default until WU-09: everything simulates, nothing is unexecutable.
      if (config.simOnly) return { ok: true, runner: sim };

      if (!isKnownScaffold(scaffold)) {
        return {
          ok: false,
          code: 'SCAFFOLD_NOT_EXECUTABLE',
          message: `unknown scaffold ${scaffold}`,
        };
      }

      // Scaffolds the catalog does not claim as executable are simulated —
      // they exist as fleet configuration, not as real runtimes (spec wu-04,
      // "Used automatically when agent.harness.scaffold !== 'claude-code'").
      if (!EXECUTABLE_SCAFFOLDS.includes(scaffold)) return { ok: true, runner: sim };

      const runner = drivers.get(scaffold);
      if (!runner) {
        return {
          ok: false,
          code: 'SCAFFOLD_NOT_EXECUTABLE',
          message: `no runner registered for scaffold ${scaffold}`,
        };
      }
      if (!EXECUTABLE_PROVIDERS.includes(agent.provider)) {
        return {
          ok: false,
          code: 'PROVIDER_NOT_EXECUTABLE',
          message: `provider ${agent.provider} cannot execute runs`,
        };
      }
      return { ok: true, runner };
    },
  };
}
