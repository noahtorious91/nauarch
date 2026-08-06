// React bindings for the fleet store.

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createFleetStore, type FleetState, type FleetStore } from './fleet.js';

const StoreContext = createContext<FleetStore | null>(null);

export function FleetProvider({ store, children }: { store?: FleetStore; children: ReactNode }) {
  const value = useMemo(() => store ?? createFleetStore(), [store]);

  useEffect(() => {
    void value.hydrate();
    return value.connect();
  }, [value]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): FleetStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside <FleetProvider>');
  return store;
}

/**
 * Subscribes to the whole state object.
 *
 * The subscription must be on the state itself, not on a selector result:
 * useSyncExternalStore compares snapshots by reference, and a selector like
 * `s => s.order.map(...)` returns a fresh array every call, which reads as
 * "changed" on every render and loops forever.
 */
export function useFleetState(): FleetState {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

export function useFleet<T>(select: (state: FleetState) => T): T {
  return select(useFleetState());
}

/** Agents in roster order. */
export function useAgents() {
  return useFleet((s) => s.order.map((id) => s.agents[id]!).filter(Boolean));
}

export function useAgent(id: string | undefined) {
  return useFleet((s) => (id ? (s.agents[id] ?? null) : null));
}

/** Subscribes to an agent's log stream for as long as the component lives. */
export function useAgentLogs(agentId: string | undefined) {
  const store = useStore();
  useEffect(() => {
    if (!agentId) return;
    return store.subscribeLogs(agentId);
  }, [store, agentId]);
  return useFleet((s) => (agentId ? (s.logs[agentId] ?? []) : []));
}
