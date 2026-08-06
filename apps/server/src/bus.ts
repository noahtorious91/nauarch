import { EventEmitter } from 'node:events';
import type {
  Agent,
  AgentAction,
  FleetEvent,
  FleetSummary,
  LogEntry,
} from '@nauarch/shared';

// In-process pub/sub connecting the API layer to the WS hub now and the
// WU-04 orchestrator later ('action' is the ActionBus channel).
export interface BusEvents {
  'agent-updated': Agent;
  log: LogEntry;
  event: FleetEvent;
  summary: FleetSummary;
  action: { action: AgentAction; agent: Agent };
  /** Newly spawned agent; the orchestrator starts a run for continuous ones. */
  spawned: Agent;
}

export function createBus() {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(100);
  return {
    emit<K extends keyof BusEvents & string>(kind: K, payload: BusEvents[K]): void {
      emitter.emit(kind, payload);
    },
    /** Subscribe; returns an unsubscribe function. */
    on<K extends keyof BusEvents & string>(kind: K, fn: (payload: BusEvents[K]) => void): () => void {
      emitter.on(kind, fn);
      return () => emitter.off(kind, fn);
    },
  };
}

export type Bus = ReturnType<typeof createBus>;
