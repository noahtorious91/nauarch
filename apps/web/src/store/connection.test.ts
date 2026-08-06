// Connection lifecycle: hydrate, live updates, and re-hydration after a
// dropped socket (spec wu-14 acceptance criteria).

import { describe, expect, it, vi } from 'vitest';
import type { Agent } from '@nauarch/shared';
import { createFleetStore } from './fleet.js';

const now = new Date().toISOString();

const agent = (id: string, over: Partial<Agent> = {}): Agent =>
  ({
    id,
    name: `unit-${id}`,
    profile: 'coding',
    provider: 'anthropic',
    model: 'claude-sonnet-4.6',
    region: 'us-east-1',
    status: 'idle',
    harness: { scaffold: 'claude-code', sandbox: 'local-shell' },
    trigger: 'ondemand',
    schedule: null,
    task: null,
    progress: 0,
    elapsedSec: 0,
    nextRunSec: null,
    idleForSec: null,
    error: null,
    claudeMd: '',
    tools: {},
    temperature: 0.5,
    memoryType: 'stateless',
    memory: { content: '', version: 0, sizeKb: 0, updatedAt: now },
    metrics: { tasksDone: 0, errRatePct: 0, tokensK: 0, latencyMs: 0, cpuPct: 0, uptimeHours: 0 },
    createdAt: now,
    updatedAt: now,
    ...over,
  }) as Agent;

/** Minimal controllable WebSocket stand-in. */
class FakeSocket {
  static instances: FakeSocket[] = [];
  readyState = 1;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;

  constructor() {
    FakeSocket.instances.push(this);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
  open() {
    this.onopen?.();
  }
  deliver(frame: unknown) {
    this.onmessage?.({ data: JSON.stringify(frame) });
  }
}

function fetchStub(agents: Agent[]) {
  return vi.fn(async (url: string) => {
    const body = url.includes('/api/agents?')
      ? { agents }
      : url.includes('/api/agents')
        ? { agents }
        : url.includes('/fleet/events')
          ? { events: [] }
          : { summary: null };
    return { ok: true, json: async () => body } as unknown as Response;
  });
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('fleet store connection', () => {
  it('hydrates from REST, then applies WS frames', async () => {
    FakeSocket.instances = [];
    const doFetch = fetchStub([agent('AGT-1042')]);
    const store = createFleetStore({
      fetchImpl: doFetch as unknown as typeof fetch,
      socketFactory: () => new FakeSocket() as unknown as WebSocket,
      wsUrl: 'ws://test/ws',
    });

    await store.hydrate();
    expect(store.getSnapshot().order).toEqual(['AGT-1042']);

    const stop = store.connect();
    FakeSocket.instances[0]!.open();
    await flush();
    expect(store.getSnapshot().connection).toBe('live');

    FakeSocket.instances[0]!.deliver({
      kind: 'agent-updated',
      agent: agent('AGT-1042', { status: 'active', progress: 55 }),
    });
    expect(store.getSnapshot().agents['AGT-1042']!.progress).toBe(55);
    stop();
  });

  it('goes offline on a dropped socket, reconnects, and re-hydrates', async () => {
    FakeSocket.instances = [];
    const doFetch = fetchStub([agent('AGT-1042'), agent('AGT-1043')]);
    const store = createFleetStore({
      fetchImpl: doFetch as unknown as typeof fetch,
      socketFactory: () => new FakeSocket() as unknown as WebSocket,
      wsUrl: 'ws://test/ws',
      retryBaseMs: 1,
    });

    const stop = store.connect();
    FakeSocket.instances[0]!.open();
    await flush();
    expect(store.getSnapshot().connection).toBe('live');
    const hydrationsBefore = doFetch.mock.calls.length;

    // Kill the socket.
    FakeSocket.instances[0]!.close();
    expect(store.getSnapshot().connection).toBe('offline');

    // Backoff fires a fresh socket.
    await new Promise((r) => setTimeout(r, 10));
    expect(FakeSocket.instances.length).toBe(2);

    FakeSocket.instances[1]!.open();
    await flush();
    expect(store.getSnapshot().connection).toBe('live');
    // Re-hydrated: anything that changed while offline never arrived as a frame.
    expect(doFetch.mock.calls.length).toBeGreaterThan(hydrationsBefore);
    stop();
  });

  it('re-hydration drops agents deleted while offline — no ghost cards', async () => {
    FakeSocket.instances = [];
    let roster = [agent('AGT-1042'), agent('AGT-1043')];
    const doFetch = vi.fn(async (url: string) => {
      const body = url.includes('/fleet/events')
        ? { events: [] }
        : url.includes('/fleet/summary')
          ? { summary: null }
          : { agents: roster };
      return { ok: true, json: async () => body } as unknown as Response;
    });
    const store = createFleetStore({
      fetchImpl: doFetch as unknown as typeof fetch,
      socketFactory: () => new FakeSocket() as unknown as WebSocket,
      wsUrl: 'ws://test/ws',
      retryBaseMs: 1,
    });

    await store.hydrate();
    expect(store.getSnapshot().order).toHaveLength(2);

    roster = [agent('AGT-1042')];
    await store.hydrate();
    expect(store.getSnapshot().order).toEqual(['AGT-1042']);
  });

  it('resubscribes log streams after a reconnect', async () => {
    FakeSocket.instances = [];
    const doFetch = vi.fn(async () => ({ ok: true, json: async () => ({ entries: [] }) }) as unknown as Response);
    const store = createFleetStore({
      fetchImpl: doFetch as unknown as typeof fetch,
      socketFactory: () => new FakeSocket() as unknown as WebSocket,
      wsUrl: 'ws://test/ws',
      retryBaseMs: 1,
    });

    const stop = store.connect();
    FakeSocket.instances[0]!.open();
    await flush();
    store.subscribeLogs('AGT-1042');
    expect(FakeSocket.instances[0]!.sent.some((m) => m.includes('subscribe-logs'))).toBe(true);

    FakeSocket.instances[0]!.close();
    await new Promise((r) => setTimeout(r, 10));
    FakeSocket.instances[1]!.open();
    await flush();
    expect(FakeSocket.instances[1]!.sent.some((m) => m.includes('subscribe-logs'))).toBe(true);
    stop();
  });
});
