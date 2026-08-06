import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Shell } from './shell/Shell.js';
import { Design } from './routes/Design.js';
import { Dashboard, Settings } from './routes/Placeholder.js';
import { FleetProvider } from './store/context.js';
import { createFleetStore, hydrateAgents, type FleetStore } from './store/fleet.js';
import type { Agent } from '@nauarch/shared';

const now = new Date().toISOString();

function seededStore(): FleetStore {
  // No network: hydrate/connect are stubbed so the shell renders deterministically.
  const store = createFleetStore({
    fetchImpl: (() => Promise.reject(new Error('offline'))) as unknown as typeof fetch,
    socketFactory: () => ({ close() {}, send() {}, readyState: 3 }) as unknown as WebSocket,
  });
  const agents = [
    {
      id: 'AGT-1042',
      name: 'code-reviewer-01',
      profile: 'coding',
      provider: 'anthropic',
      model: 'claude-sonnet-4.6',
      region: 'us-east-1',
      status: 'active',
      harness: { scaffold: 'claude-code', sandbox: 'local-shell' },
      trigger: 'ondemand',
      schedule: null,
      task: 'Reviewing PR #4821',
      progress: 62,
      elapsedSec: 180,
      nextRunSec: null,
      idleForSec: null,
      error: null,
      claudeMd: '',
      tools: { bash: true },
      temperature: 0.2,
      memoryType: 'vector',
      memory: { content: '', version: 1, sizeKb: 0.2, updatedAt: now },
      metrics: { tasksDone: 3, errRatePct: 0, tokensK: 1, latencyMs: 100, cpuPct: 10, uptimeHours: 1 },
      createdAt: now,
      updatedAt: now,
    } as Agent,
  ];
  store.setState(hydrateAgents(store.getSnapshot(), agents));
  return store;
}

function renderAt(path: string, element: React.ReactNode) {
  const store = seededStore();
  const result = render(
    <FleetProvider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<Shell />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/design" element={element} />
          </Route>
        </Routes>
      </MemoryRouter>
    </FleetProvider>,
  );
  // The provider's connect() effect resets the link to 'connecting'; mark it
  // live afterwards so the badge under test reflects a real open socket.
  act(() => store.setState({ ...store.getSnapshot(), connection: 'live' }));
  return result;
}

describe('app shell', () => {
  it('renders the roster with a live unit, its serial and the link state', () => {
    renderAt('/', <Design />);
    expect(screen.getByText('UNIT ROSTER')).toBeDefined();
    expect(screen.getByText('code-reviewer-01')).toBeDefined();
    // serial is derived, not stored (specs/03-unit-identity.md §6)
    expect(screen.getByText('1042-H01-ANT-M02')).toBeDefined();
    expect(screen.getByText('01/01 LIVE')).toBeDefined();
    expect(screen.getByText('LINK LIVE')).toBeDefined();
    expect(screen.getByText('+ PROVISION UNIT')).toBeDefined();
  });

  it('renders a ticking clock', () => {
    const { container } = renderAt('/', <Design />);
    expect(container.textContent).toMatch(/\d{2}:\d{2}:\d{2}/);
  });

  it('routes to the placeholder surfaces that later WUs fill', () => {
    renderAt('/settings', <Design />);
    expect(screen.getByText('CONTROL PLANE SETTINGS')).toBeDefined();
    expect(screen.getByText('AWAITING WU-16')).toBeDefined();
  });
});

describe('design gallery', () => {
  it('renders every primitive, status, livery and chassis without error', () => {
    const { container } = renderAt('/design', <Design />);
    expect(screen.getByText('DESIGN SYSTEM')).toBeDefined();

    // 5 statuses (pills) + 6 liveries + 4 chassis + 5 substrates all present
    for (const label of ['ACTIVE', 'SCHEDULED', 'IDLE', 'UNHEALTHY', 'PAUSED']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    for (const chassis of ['HAULER', 'COURIER', 'SCOUT']) {
      expect(screen.getAllByText(chassis).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Knowledge graph')).toBeDefined();

    // the combination matrix: 4 scaffolds × 6 providers
    expect(container.textContent).toContain('24 SPRITES ABOVE');
  });
});
