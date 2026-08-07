import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Agent, SpawnDraft } from '@nauarch/shared';
import { Shell } from '../../shell/Shell.js';
import { Dashboard } from '../Placeholder.js';
import { FleetProvider } from '../../store/context.js';
import { createFleetStore, hydrateAgents, type FleetStore } from '../../store/fleet.js';
import { AgentConfigRoute, NewAgentRoute } from './Configurator.js';
import { PATCH_DEBOUNCE_MS } from './useDebouncedPatch.js';
import { draftStash } from './draft.js';

const now = new Date().toISOString();

function makeAgent(over: Partial<Agent> = {}): Agent {
  return {
    id: 'AGT-1042',
    name: 'code-reviewer-01',
    profile: 'coding',
    provider: 'anthropic',
    model: 'claude-sonnet-4.6',
    region: 'us-east-1',
    status: 'idle',
    harness: { scaffold: 'claude-code', sandbox: 'local-shell' },
    trigger: 'ondemand',
    schedule: null,
    task: 'Reviewing PR #4821',
    progress: 0,
    elapsedSec: 0,
    nextRunSec: null,
    idleForSec: 30,
    error: null,
    claudeMd: '# Reviewer',
    tools: { bash: true, git: true },
    temperature: 0.2,
    memoryType: 'vector',
    memory: { content: '', version: 1, sizeKb: 0, updatedAt: now },
    metrics: { tasksDone: 3, errRatePct: 0, tokensK: 1, latencyMs: 90, cpuPct: 4, uptimeHours: 2 },
    createdAt: now,
    updatedAt: now,
    ...over,
  };
}

interface Call {
  method: string;
  url: string;
  body?: Record<string, unknown>;
}

interface Reply {
  status: number;
  body?: unknown;
}

/**
 * A fleet store over a scripted server: hydration always works, and a test
 * overrides only the write it cares about.
 */
function harness(
  agents: Agent[],
  override?: (call: Call) => Reply | undefined,
): { store: FleetStore; calls: Call[]; agents: Agent[] } {
  const calls: Call[] = [];
  const list = [...agents];

  const respond = (call: Call): Reply => {
    const custom = override?.(call);
    if (custom) return custom;

    if (call.method === 'GET' && call.url.startsWith('/api/agents?')) return { status: 200, body: { agents: list } };
    if (call.method === 'GET' && call.url === '/api/agents') return { status: 200, body: { agents: list } };
    if (call.method === 'GET' && call.url.startsWith('/api/fleet/events')) return { status: 200, body: { events: [] } };
    if (call.method === 'GET' && call.url.startsWith('/api/fleet/summary')) {
      return { status: 200, body: { summary: null } };
    }
    if (call.method === 'POST' && call.url === '/api/agents') {
      const draft = call.body as unknown as SpawnDraft;
      const created = makeAgent({
        id: 'AGT-2001',
        name: draft.name || `${draft.profile}-agent`,
        profile: draft.profile,
        provider: draft.provider,
        model: draft.model,
        region: draft.region,
        harness: { scaffold: draft.scaffold, sandbox: draft.sandbox },
        trigger: draft.trigger,
        task: draft.task || null,
        claudeMd: draft.claudeMd,
        tools: draft.tools,
        temperature: draft.temperature,
        memoryType: draft.memoryType,
      });
      list.push(created);
      return { status: 201, body: { agents: [created] } };
    }
    if (call.method === 'PATCH') {
      const idx = list.findIndex((a) => `/api/agents/${a.id}` === call.url);
      const patched = { ...list[idx]!, ...(call.body as Partial<Agent>) };
      list[idx] = patched;
      return { status: 200, body: { agent: patched } };
    }
    if (call.method === 'DELETE') return { status: 204 };
    if (call.method === 'POST' && call.url.endsWith('/actions')) {
      return { status: 200, body: { agent: list[0] } };
    }
    return { status: 404, body: { error: { code: 'NOT_FOUND', message: 'no route' } } };
  };

  const fetchImpl = (async (url: string, init?: RequestInit) => {
    const call: Call = {
      method: init?.method ?? 'GET',
      url: String(url),
      body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
    };
    calls.push(call);
    const reply = respond(call);
    return {
      ok: reply.status < 400,
      status: reply.status,
      json: async () => reply.body,
    };
  }) as unknown as typeof fetch;

  const store = createFleetStore({
    fetchImpl,
    socketFactory: () => ({ close() {}, send() {}, readyState: 3 }) as unknown as WebSocket,
  });
  store.setState(hydrateAgents(store.getSnapshot(), agents));
  return { store, calls, agents: list };
}

function renderAt(path: string, store: FleetStore) {
  return render(
    <FleetProvider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Dashboard />} />
            <Route path="agents/new" element={<NewAgentRoute />} />
            <Route path="agents/:id/config" element={<AgentConfigRoute />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </FleetProvider>,
  );
}

/** Let the store's hydrate promise settle before asserting. */
const settle = () => act(async () => undefined);

beforeEach(() => draftStash.clear());
afterEach(() => {
  // vitest runs without globals, so testing-library's auto-cleanup is not
  // registered — without this every render stacks in the same document.
  cleanup();
  vi.useRealTimers();
});

describe('configurator layout', () => {
  it('renders all six sections and the render rail for a blank draft', async () => {
    const { store } = harness([]);
    const { container } = renderAt('/agents/new', store);
    await settle();

    // Several of these read twice — once as a section header, once as a spec
    // row in the rail — which is the point: the rail mirrors the form.
    for (const label of [
      'DESIGNATION BRIEF',
      'HARNESS CHASSIS',
      'MEMORY SUBSTRATE',
      'MODEL PROVIDER',
      'RUNTIME PARAMETERS',
      'DEPLOYMENT ENVELOPE',
    ]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }

    // Sections 02–04 offer every catalog entry.
    expect(screen.getByText('HAULER')).toBeDefined();
    expect(screen.getByText('Knowledge graph')).toBeDefined();
    expect(screen.getByText('OpenRouter')).toBeDefined();

    // 05 is open by default (the display setting) with all 12 grants.
    expect(screen.getByLabelText('temperature')).toBeDefined();
    expect(screen.getByLabelText('directive')).toBeDefined();
    expect(container.textContent).toContain('■ BASH');
    expect(container.textContent).toContain('□ SLACK');

    // The rail previews an undeployed unit as 000 and shows the fallback name.
    expect(screen.getByText('UNIT RENDER')).toBeDefined();
    expect(container.textContent).toContain('CONTROL PLANE / PROVISION UNIT / 000-H01-ANT-M00');
    expect(screen.getByText('coding-agent')).toBeDefined();
    expect(screen.getByText('DEPLOY ▸')).toBeDefined();
    expect(screen.getByText('STAGED')).toBeDefined();
  });

  it('keeps the render rail consistent with the form as the draft changes', async () => {
    const { store } = harness([]);
    const { container } = renderAt('/agents/new', store);
    await settle();

    expect(container.textContent).toContain('000-H01-ANT-M00.T050.01F');

    fireEvent.click(screen.getByText('Knowledge graph'));
    fireEvent.click(screen.getByText('COURIER'));
    fireEvent.change(screen.getByLabelText('temperature'), { target: { value: '0.9' } });

    expect(container.textContent).toContain('000-H02-ANT-M04.T090.01F');
    expect(screen.getByText('M-04 KNOWLEDGE GRAPH')).toBeDefined();
    // Both the slider readout and the rail's 05 row.
    expect(screen.getAllByText('0.90')).toHaveLength(2);

    // Tool grants move the tick cells and the 05 spec row together.
    expect(screen.getByText('05/12')).toBeDefined();
    fireEvent.click(screen.getByText('□ SLACK'));
    expect(screen.getByText('06/12')).toBeDefined();
  });
});

describe('provisioning a unit', () => {
  it('deploys the configured draft and lands on the new unit’s config route', async () => {
    const { store, calls } = harness([]);
    const { container } = renderAt('/agents/new', store);
    await settle();

    fireEvent.change(screen.getByLabelText('unit name'), { target: { value: 'night-shift' } });
    fireEvent.change(screen.getByLabelText('designation brief'), {
      target: { value: 'watch the queue' },
    });
    fireEvent.click(screen.getByText('Google'));
    // By scaffold label, not chassis: two scaffolds share the SCOUT silhouette
    // (specs/03-unit-identity.md §4).
    fireEvent.click(screen.getByText('Cursor-style'));
    fireEvent.click(screen.getByText('Vector store'));
    fireEvent.click(screen.getByText('EU-WEST-1'));

    await act(async () => {
      fireEvent.click(screen.getByText('DEPLOY ▸'));
    });

    const post = calls.find((c) => c.method === 'POST' && c.url === '/api/agents');
    expect(post?.body).toMatchObject({
      name: 'night-shift',
      task: 'watch the queue',
      provider: 'google',
      model: 'gemini-2.5-pro',
      scaffold: 'cursor-agent',
      memoryType: 'vector',
      region: 'eu-west-1',
      count: 1,
    });

    // …and the flow lands on the created unit, not back on a blank draft.
    expect(container.textContent).toContain('CONTROL PLANE / UNIT CONFIG / 2001-H03-GGL-M02');
    expect(screen.getByText('WAKE ▸')).toBeDefined();
    expect(draftStash.read()).toBeNull();
  });

  it('preserves a dirty draft across in-app navigation and warns on unload', async () => {
    const { store } = harness([]);
    renderAt('/agents/new', store);
    await settle();

    fireEvent.change(screen.getByLabelText('unit name'), { target: { value: 'half-typed' } });

    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);

    // Leave for the dashboard and come back the way an operator would.
    fireEvent.click(screen.getByText('FLEET'));
    expect(screen.queryByLabelText('unit name')).toBeNull();
    fireEvent.click(screen.getByText('+ PROVISION UNIT'));

    expect(screen.getByLabelText<HTMLInputElement>('unit name').value).toBe('half-typed');
  });
});

describe('editing a deployed unit', () => {
  it('debounces a single PATCH of only what changed', async () => {
    vi.useFakeTimers();
    const { store, calls } = harness([makeAgent()]);
    renderAt('/agents/AGT-1042/config', store);
    await settle();

    fireEvent.change(screen.getByLabelText('temperature'), { target: { value: '0.6' } });
    fireEvent.change(screen.getByLabelText('temperature'), { target: { value: '0.75' } });
    expect(screen.getByText('UNSAVED')).toBeDefined();
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);

    await act(async () => {
      vi.advanceTimersByTime(PATCH_DEBOUNCE_MS + 1);
    });

    const patches = calls.filter((c) => c.method === 'PATCH');
    expect(patches).toHaveLength(1);
    expect(patches[0]!.url).toBe('/api/agents/AGT-1042');
    expect(patches[0]!.body).toEqual({ temperature: 0.75 });
    expect(screen.getByText('SYNCED')).toBeDefined();
  });

  it('reverts and reports a rejected patch', async () => {
    vi.useFakeTimers();
    const { store } = harness([makeAgent()], (call) =>
      call.method === 'PATCH'
        ? { status: 400, body: { error: { code: 'VALIDATION', message: 'invalid request' } } }
        : undefined,
    );
    renderAt('/agents/AGT-1042/config', store);
    await settle();

    const name = screen.getByLabelText<HTMLInputElement>('unit name');
    fireEvent.change(name, { target: { value: 'renamed' } });
    await act(async () => {
      vi.advanceTimersByTime(PATCH_DEBOUNCE_MS + 1);
    });

    expect(screen.getByLabelText<HTMLInputElement>('unit name').value).toBe('code-reviewer-01');
    expect(screen.getByText('REJECTED · invalid request')).toBeDefined();
  });

  it('reconciles the WS frame without clobbering an unsaved edit', async () => {
    vi.useFakeTimers();
    const { store } = harness([makeAgent()]);
    renderAt('/agents/AGT-1042/config', store);
    await settle();

    fireEvent.change(screen.getByLabelText('directive'), { target: { value: '# mine' } });
    // A run's progress arrives mid-edit; the form must not jump.
    act(() => {
      store.setState({
        ...store.getSnapshot(),
        agents: { 'AGT-1042': makeAgent({ status: 'active', progress: 40 }) },
      });
    });

    expect(screen.getByLabelText<HTMLTextAreaElement>('directive').value).toBe('# mine');
    // The status pill and the roster row both moved to the new status.
    expect(screen.getAllByText('ACTIVE')).toHaveLength(2);
  });

  it('renders a 409 on the card that caused it, not as a toast', async () => {
    const { store } = harness([makeAgent()], (call) =>
      call.url.endsWith('/actions')
        ? {
            status: 409,
            body: {
              error: {
                code: 'SCAFFOLD_NOT_EXECUTABLE',
                message: 'no runner registered for scaffold claude-code',
              },
            },
          }
        : undefined,
    );
    renderAt('/agents/AGT-1042/config', store);
    await settle();

    await act(async () => {
      fireEvent.click(screen.getByText('WAKE ▸'));
    });

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('no runner registered for scaffold claude-code');
    // On the selected chassis card — HAULER is what has to change to clear it.
    const card = alert.closest('div[style*="clip-path"]') as HTMLElement;
    expect(within(card).getByText('HAULER')).toBeDefined();

    // Choosing another chassis retires the refusal.
    fireEvent.click(screen.getByText('COURIER'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('refuses to wake a unit that is already active', async () => {
    const { store } = harness([makeAgent({ status: 'active' })]);
    renderAt('/agents/AGT-1042/config', store);
    await settle();

    expect(screen.getByText<HTMLButtonElement>('WAKE ▸').closest('button')!.disabled).toBe(true);
  });

  it('explains an id the fleet does not have', async () => {
    const { store } = harness([makeAgent()]);
    renderAt('/agents/AGT-9999/config', store);
    await settle();
    expect(screen.getByText('NO SUCH UNIT · AGT-9999')).toBeDefined();
  });
});
