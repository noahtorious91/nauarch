// Operator action state machine (specs/01-domain-model.md, "AgentStatus
// state machine"). Pure: callers apply side effects (resets, error strings).

import { z } from 'zod';
import type { AgentStatus } from './domain.js';

export const AGENT_ACTIONS = ['wake', 'pause', 'restart', 'stop', 'kill'] as const;
export const AgentActionSchema = z.enum(AGENT_ACTIONS);
export type AgentAction = z.infer<typeof AgentActionSchema>;

/** Error string set by `kill` (see the state machine table). */
export const KILLED_BY_OPERATOR = 'terminated by operator';

/** Error string set by boot recovery on agents left `active` by a crash (WU-04). */
export const SERVER_RESTARTED_MID_RUN = 'server restarted mid-run';

/**
 * Next status for an operator action, or null if the transition is invalid:
 * - wake:    idle | scheduled | paused → active
 * - pause:   any except paused → paused
 * - restart: any → active (caller clears error, resets progress/elapsed)
 * - stop:    active → idle (graceful)
 * - kill:    any → unhealthy (caller sets KILLED_BY_OPERATOR)
 */
export function actionTransition(status: AgentStatus, action: AgentAction): AgentStatus | null {
  switch (action) {
    case 'wake':
      return status === 'idle' || status === 'scheduled' || status === 'paused' ? 'active' : null;
    case 'pause':
      return status !== 'paused' ? 'paused' : null;
    case 'restart':
      return 'active';
    case 'stop':
      return status === 'active' ? 'idle' : null;
    case 'kill':
      return 'unhealthy';
  }
}
