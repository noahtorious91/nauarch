// Deterministic schedule helpers ported from the prototype
// (scheduleSummaryOf, cronEstimate, spawnAgents.calcNext). Real evaluation
// (actual cron parsing, restart-safe firing) is WU-07; these are the
// placeholder estimates the prototype used, kept because they are
// deterministic — no randomness involved.

import type { ScheduleSpec } from './domain.js';

const UNIT_SECONDS = { minutes: 60, hours: 3600, days: 86400 } as const;

/** Human summary, e.g. "every 15 minutes" or "cron · 0 9 * * *". */
export function scheduleSummary(spec: ScheduleSpec): string {
  if (spec.mode === 'cron') return `cron · ${spec.expr}`;
  const unit = spec.unit.replace(/s$/, '');
  return `every ${spec.every} ${unit}${spec.every !== 1 ? 's' : ''}`;
}

/** Prototype's cronEstimate: rough seconds until a 5-field cron next fires. */
export function cronEstimateSec(expr: string): number {
  const p = expr.trim().split(/\s+/);
  const m = /^\*\/(\d+)$/.exec(p[0] ?? '');
  if (m) return Math.max(60, Number(m[1]) * 60);
  if (p[0] && p[0] !== '*' && p[1] === '*') return 3600;
  if (p[1] && p[1] !== '*' && (p[2] === '*' || !p[2])) return 6 * 3600;
  return 900;
}

/**
 * Placeholder countdown for a schedule (prototype calcNext): interval →
 * period (or time until startDate/startTime when that lies in the future);
 * cron → cronEstimateSec.
 */
export function estimateNextRunSec(spec: ScheduleSpec, now: Date = new Date()): number {
  if (spec.mode === 'cron') return cronEstimateSec(spec.expr);
  const period = spec.every * UNIT_SECONDS[spec.unit];
  if (spec.startDate) {
    const startTs = Date.parse(`${spec.startDate}T${spec.startTime ?? '00:00'}`);
    if (!Number.isNaN(startTs) && startTs > now.getTime()) {
      return Math.round((startTs - now.getTime()) / 1000);
    }
  }
  return period;
}
