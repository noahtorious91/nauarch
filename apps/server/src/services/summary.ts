import {
  AGENT_STATUS_KEYS,
  PROFILE_KEYS,
  type FleetSummary,
} from '@nauarch/shared';
import type { Repos } from '../repos/index.js';

// last24h token/task numbers are placeholders until WU-10's real rollups
// (see wu-03 Decisions): counts come from fleet_events, tokensK is the
// cumulative sum over agent metrics.
export function computeSummary(repos: Repos): FleetSummary {
  const agents = repos.agents.list();
  const total = agents.length;

  const counts = Object.fromEntries(AGENT_STATUS_KEYS.map((s) => [s, 0])) as FleetSummary['counts'];
  const profiles = Object.fromEntries(PROFILE_KEYS.map((p) => [p, 0])) as FleetSummary['profiles'];
  let tokensK = 0;
  for (const a of agents) {
    counts[a.status] += 1;
    profiles[a.profile] += 1;
    tokensK += a.metrics.tokensK;
  }

  const healthSegments = AGENT_STATUS_KEYS.filter((s) => counts[s] > 0).map((status) => ({
    status,
    count: counts[status],
    pct: Math.round((counts[status] / total) * 1000) / 10,
  }));

  const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const recent = repos.events.since(cutoff);
  const last24h = {
    tasksCompleted: recent.filter((e) => e.kind === 'complete').length,
    errors: recent.filter((e) => e.kind === 'error').length,
    spawns: recent.filter((e) => e.kind === 'action' && e.msg.startsWith('spawned')).length,
    tokensK,
  };

  return { total, counts, profiles, healthSegments, last24h };
}
