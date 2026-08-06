// Simulated driver: a deterministic-by-seed reimplementation of the
// prototype's tick loop (app.dc.js: tick()/streamLine()/pickError()). It makes
// the whole control plane live before any real runner exists.
//
// Randomness here is deliberate and confined to this file — it is the
// simulation. Every draw comes from a seeded PRNG, so a run is reproducible.

import type { Profile } from '@nauarch/shared';
import type { SimConfig } from '../config.js';
import { createEventChannel } from './channel.js';
import type { AgentRunner, RunContext, RunHandle, RunnerEvent } from './types.js';

/** Prototype error taxonomy (pickError). */
export const SIM_ERRORS = [
  'rate limit exceeded (429)',
  'tool timeout after 30s',
  'OOM · heap exhausted',
  'auth token expired',
  'upstream 503 · model gw',
  'context overflow 200k',
  'sandbox crashed',
  'loop guard tripped',
] as const;

/** Prototype streamLine() pools. */
const STREAM_LINES: Record<Profile, readonly string[]> = {
  coding: [
    'cloned octo/api@main',
    'npm ci · 1284 pkgs',
    'running 412 tests…',
    'tests 408/412 pass',
    'lint: 3 warnings',
    'applied patch auth.go',
    'diff +142 −38',
    'pushed agent/fix-branch',
  ],
  research: [
    'fetched 14 sources',
    'parsed 220 claims',
    'dedup → 180 unique',
    'scoring relevance',
    'embedding 1.2k chunks',
    'cross-checking dates',
    'drafting section 3/5',
  ],
  support: [
    'classified → billing',
    'confidence 0.92',
    'drafted reply',
    'routed to tier-2',
    'sentiment: negative',
    'linked KB-2281',
    'SLA 38m remaining',
  ],
};

/** Prototype memorySnippet() pools, one line appended per checkpoint. */
const MEMORY_NOTES: Record<Profile, readonly string[]> = {
  coding: [
    'repo uses pnpm, not npm',
    'CI requires signed commits',
    'staging creds live in vault/staging',
    'prefers small PRs, under 200 lines',
  ],
  research: [
    'user wants APA citations',
    'exclude paywalled sources',
    'prior brief: competitor pricing Q1',
    'flag anything post-2025 as recent',
  ],
  support: [
    'VIP tier escalates to #tier2',
    'refund policy: 14 days, no questions',
    'known bug: SSO timeout on Safari',
  ],
};

/** mulberry32 — small, fast, fully determined by its 32-bit seed. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit hash so each agent id seeds a different run sequence. */
export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function createSimRunner(config: SimConfig): AgentRunner {
  return {
    kind: 'sim',

    start(ctx: RunContext): RunHandle {
      const channel = createEventChannel<RunnerEvent>();
      const rng = createRng(ctx.seed >>> 0);
      const pick = <T>(pool: readonly T[]): T => pool[Math.floor(rng() * pool.length)] as T;
      const rint = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

      const profile = ctx.agent.profile;
      let progress = 0;
      let elapsedSec = 0;
      let cpuPct = ctx.agent.metrics.cpuPct || 20;
      let latencyMs = ctx.agent.metrics.latencyMs || 400;
      let memory = ctx.memory;
      let ticks = 0;

      let paused = false;
      let timer: ReturnType<typeof setInterval> | null = null;

      const finish = () => {
        if (timer) clearInterval(timer);
        timer = null;
        channel.close();
      };

      const tick = () => {
        if (paused || channel.closed) return;
        ticks++;

        if (rng() < config.checkpointRate) {
          const note = pick(MEMORY_NOTES[profile]);
          if (!memory.includes(note)) memory = memory.length > 0 ? `${memory}\n${note}` : note;
          channel.push({ type: 'memory-checkpoint', content: memory });
        }

        elapsedSec++;
        progress = Math.min(100, progress + 3 + rng() * 7);
        cpuPct = Math.round(clamp(cpuPct + (rng() * 16 - 8), 4, 98));
        latencyMs = Math.round(clamp(latencyMs + (rng() * 70 - 35), 120, 1700));
        channel.push({ type: 'progress', progress, elapsedSec });
        if (ticks % 5 === 0) channel.push({ type: 'metrics', cpuPct, latencyMs });

        if (rng() < config.logRate) {
          channel.push({ type: 'log', lvl: 'info', msg: pick(STREAM_LINES[profile]) });
        }

        if (progress >= 100) {
          channel.push({ type: 'metrics', cpuPct, latencyMs });
          channel.push({ type: 'completed', tokensK: rint(8, 44), latencyMs });
          finish();
        } else if (rng() < config.failureRate) {
          channel.push({ type: 'failed', error: pick(SIM_ERRORS) });
          finish();
        }
      };

      timer = setInterval(tick, Math.max(1, Math.round(1000 / config.speed)));
      timer.unref?.();

      return {
        runId: ctx.runId,
        events: channel.events,
        async pause() {
          paused = true;
        },
        async resume() {
          paused = false;
        },
        async stop() {
          finish();
        },
        async kill() {
          finish();
        },
      };
    },
  };
}
