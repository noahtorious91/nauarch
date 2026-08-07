// One live fleet state for every surface (spec wu-14).
//
// REST hydrates, WS updates, nothing polls. The reducer is pure so it can be
// tested without a socket; the store wrapper is a plain subscribe/snapshot
// pair consumed through useSyncExternalStore.

import {
  ServerFrameSchema,
  type Agent,
  type FleetEvent,
  type FleetSummary,
  type LogEntry,
  type ServerFrame,
} from '@nauarch/shared';
import { createApiClient, type ApiClient } from '../lib/api.js';

export type ConnectionState = 'connecting' | 'live' | 'offline';

export interface FleetState {
  agents: Readonly<Record<string, Agent>>;
  /** Agent ids in catalog order (numeric by id), kept stable across updates. */
  order: readonly string[];
  events: readonly FleetEvent[];
  summary: FleetSummary | null;
  /** Per-agent log tails, populated only for subscribed agents. */
  logs: Readonly<Record<string, readonly LogEntry[]>>;
  connection: ConnectionState;
  /** Set when hydration fails, so surfaces can show why they are empty. */
  error: string | null;
}

export const EMPTY_STATE: FleetState = {
  agents: {},
  order: [],
  events: [],
  summary: null,
  logs: {},
  connection: 'connecting',
  error: null,
};

/** Fleet feed depth (specs/01-domain-model.md). */
export const FEED_LIMIT = 60;
/** Per-agent log ring depth. */
export const LOG_LIMIT = 200;

const unitOf = (id: string) => Number(/(\d+)$/.exec(id)?.[1] ?? 0);

function insertOrdered(order: readonly string[], id: string): readonly string[] {
  if (order.includes(id)) return order;
  const next = [...order, id];
  next.sort((a, b) => unitOf(a) - unitOf(b));
  return next;
}

/** Pure frame application — the whole live-update surface in one function. */
export function applyFrame(state: FleetState, frame: ServerFrame): FleetState {
  switch (frame.kind) {
    case 'agent-updated': {
      const agent = frame.agent;
      return {
        ...state,
        agents: { ...state.agents, [agent.id]: agent },
        order: insertOrdered(state.order, agent.id),
      };
    }
    case 'event':
      return { ...state, events: [frame.event, ...state.events].slice(0, FEED_LIMIT) };
    case 'summary':
      return { ...state, summary: frame.summary };
    case 'log': {
      const { agentId } = frame.entry;
      // Only track logs for agents a surface has subscribed to; an unsubscribed
      // agent's lines would grow unboundedly for no reader.
      if (!(agentId in state.logs)) return state;
      const tail = [...(state.logs[agentId] ?? []), frame.entry].slice(-LOG_LIMIT);
      return { ...state, logs: { ...state.logs, [agentId]: tail } };
    }
  }
}

export function hydrateAgents(state: FleetState, agents: readonly Agent[]): FleetState {
  const map: Record<string, Agent> = {};
  for (const a of agents) map[a.id] = a;
  const order = [...agents].sort((a, b) => unitOf(a.id) - unitOf(b.id)).map((a) => a.id);
  // Replace rather than merge: a re-hydration after reconnect must drop agents
  // deleted while we were offline, or the grid shows ghosts.
  return { ...state, agents: map, order, error: null };
}

// ---------------------------------------------------------------------------
// Store

type Listener = () => void;

export interface FleetStore {
  /** Writes. Built from the same apiBase/fetchImpl, so tests inject once. */
  readonly api: ApiClient;
  getSnapshot(): FleetState;
  subscribe(listener: Listener): () => void;
  /** REST hydration; safe to call repeatedly (reconnect re-hydrates). */
  hydrate(): Promise<void>;
  /** Opens the WS and keeps it open, reconnecting with backoff. */
  connect(): () => void;
  subscribeLogs(agentId: string): () => void;
  /**
   * Adopt an agent returned by a write. The WS frame says the same thing a
   * moment later, but a mutation must not depend on the socket being up — a
   * surface that diffs local edits against the store would otherwise keep
   * re-sending a patch the server has already applied.
   */
  applyAgent(agent: Agent): void;
  /** Test seam. */
  setState(next: FleetState): void;
}

export interface StoreOptions {
  apiBase?: string;
  wsUrl?: string;
  /** Injected for tests. */
  fetchImpl?: typeof fetch;
  socketFactory?: (url: string) => WebSocket;
  /** Reconnect backoff in ms; capped. */
  retryBaseMs?: number;
}

export function createFleetStore(options: StoreOptions = {}): FleetStore {
  const apiBase = options.apiBase ?? '';
  const doFetch = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const retryBase = options.retryBaseMs ?? 1000;

  let state = EMPTY_STATE;
  const listeners = new Set<Listener>();
  let socket: WebSocket | null = null;
  const subscribedLogs = new Set<string>();

  const emit = () => listeners.forEach((l) => l());
  const set = (next: FleetState) => {
    if (next === state) return;
    state = next;
    emit();
  };

  const send = (frame: unknown) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(frame));
  };

  async function hydrate(): Promise<void> {
    try {
      const [agentsRes, eventsRes, summaryRes] = await Promise.all([
        doFetch(`${apiBase}/api/agents`),
        doFetch(`${apiBase}/api/fleet/events?n=${FEED_LIMIT}`),
        doFetch(`${apiBase}/api/fleet/summary`),
      ]);
      if (!agentsRes.ok) throw new Error(`agents: ${agentsRes.status}`);
      const { agents } = (await agentsRes.json()) as { agents: Agent[] };
      const { events } = (await eventsRes.json()) as { events: FleetEvent[] };
      const { summary } = (await summaryRes.json()) as { summary: FleetSummary };
      set({ ...hydrateAgents(state, agents), events, summary });
    } catch (err) {
      set({ ...state, error: (err as Error).message });
    }
  }

  function connect(): () => void {
    let closed = false;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const open = () => {
      if (closed) return;
      const url =
        options.wsUrl ??
        `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
      const ws = options.socketFactory ? options.socketFactory(url) : new WebSocket(url);
      socket = ws;
      set({ ...state, connection: attempt === 0 ? 'connecting' : state.connection });

      ws.onopen = () => {
        attempt = 0;
        set({ ...state, connection: 'live' });
        // Re-hydrate on every open: anything that changed while we were away
        // never arrived as a frame.
        void hydrate();
        for (const id of subscribedLogs) send({ kind: 'subscribe-logs', agentId: id });
      };
      ws.onmessage = (ev: MessageEvent) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        const frame = ServerFrameSchema.safeParse(parsed);
        if (frame.success) set(applyFrame(state, frame.data));
      };
      ws.onclose = () => {
        socket = null;
        if (closed) return;
        set({ ...state, connection: 'offline' });
        timer = setTimeout(open, Math.min(retryBase * 2 ** attempt++, 15_000));
      };
      ws.onerror = () => ws.close();
    };

    open();
    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
      socket?.close();
      socket = null;
    };
  }

  function subscribeLogs(agentId: string): () => void {
    subscribedLogs.add(agentId);
    if (!(agentId in state.logs)) set({ ...state, logs: { ...state.logs, [agentId]: [] } });
    send({ kind: 'subscribe-logs', agentId });
    void (async () => {
      try {
        const res = await doFetch(`${apiBase}/api/agents/${agentId}/logs?n=${LOG_LIMIT}`);
        const { entries } = (await res.json()) as { entries: LogEntry[] };
        set({ ...state, logs: { ...state.logs, [agentId]: entries } });
      } catch {
        /* the WS will fill in from here */
      }
    })();

    return () => {
      subscribedLogs.delete(agentId);
      send({ kind: 'unsubscribe-logs', agentId });
      const rest = { ...state.logs };
      delete rest[agentId];
      set({ ...state, logs: rest });
    };
  }

  return {
    api: createApiClient({ apiBase, fetchImpl: doFetch }),
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    hydrate,
    connect,
    subscribeLogs,
    applyAgent: (agent) => set(applyFrame(state, { kind: 'agent-updated', agent })),
    setState: set,
  };
}
