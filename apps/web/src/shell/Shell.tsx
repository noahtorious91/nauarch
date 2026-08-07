// The app shell: sticky header + roster sidebar + routed main column
// (specs/02-design-system.md §6, wu-14). Every surface renders inside this.

import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { APP_VERSION, STATUS_COLORS, type Agent } from '@nauarch/shared';
import {
  ActionButton,
  Barcode,
  RosterRow,
  Sprite,
  serialOf,
  tokens,
  type as t,
} from '@nauarch/ui';
import { useAgents, useFleet, useStore } from '../store/context.js';
import { ApiError } from '../lib/api.js';
import { useClock } from '../lib/useClock.js';
import { useSettings } from '../lib/settings.js';

const CONNECTION_LABEL = {
  live: 'LINK LIVE',
  connecting: 'LINK…',
  offline: 'LINK DOWN',
} as const;

function ConnectionBadge() {
  const connection = useFleet((s) => s.connection);
  // Reuses the status palette so "system health" and "agent health" read the
  // same way across the product.
  const color =
    connection === 'live'
      ? STATUS_COLORS.active
      : connection === 'connecting'
        ? STATUS_COLORS.scheduled
        : STATUS_COLORS.unhealthy;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, ...t.mono(10, 700, 0.14), color }}>
      <span
        style={{
          width: 5,
          height: 5,
          background: color,
          animation: connection === 'live' ? undefined : 'pxBlink 1.2s ease-in-out infinite',
        }}
      />
      {CONNECTION_LABEL[connection]}
    </span>
  );
}

function Roster() {
  const agents = useAgents();
  const store = useStore();
  const navigate = useNavigate();
  const { id: selectedId } = useParams();
  const { compactSidebar } = useSettings();
  const deployed = agents.filter((a) => a.status === 'active').length;

  /**
   * Removal is confirmed by the endpoint, not by the UI guessing: the first
   * DELETE is honest, and only its 409 asks the operator whether an active
   * unit should be forced (spec wu-15, wu-03 `AGENT_ACTIVE`).
   */
  async function remove(agent: Agent): Promise<void> {
    try {
      await store.api.deleteAgent(agent.id);
    } catch (err) {
      if (!(err instanceof ApiError) || err.code !== 'AGENT_ACTIVE') throw err;
      if (!window.confirm(`${agent.name} is running. Terminate and remove it?`)) return;
      await store.api.deleteAgent(agent.id, true);
    }
    // Deletion has no WS frame of its own; re-hydrate so the roster and the
    // fleet agree immediately.
    await store.hydrate();
    if (agent.id === selectedId) navigate('/');
  }

  return (
    <aside
      style={{
        width: compactSidebar ? 246 : 296,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        background: tokens.panel,
        borderRight: `1px solid ${tokens.line}`,
        overflowY: 'auto',
      }}
    >
      <div style={{ padding: '16px 14px 10px', borderBottom: `1px solid ${tokens.line}` }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            marginBottom: 10,
          }}
        >
          <Link to="/" style={{ ...t.mono(11, 700, 0.18), color: tokens.text, textDecoration: 'none' }}>
            UNIT ROSTER
          </Link>
          <span style={{ ...t.mono(10, 400, 0), color: tokens.muted }}>
            {String(deployed).padStart(2, '0')}/{String(agents.length).padStart(2, '0')} LIVE
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 12 }}>
          {agents.map((a) => (
            <div
              key={a.id}
              onClick={() => navigate(`/agents/${a.id}/config`)}
              title={`${a.name} · ${a.status}`}
              style={{
                width: 11,
                height: 11,
                cursor: 'pointer',
                background: STATUS_COLORS[a.status],
                boxShadow: `0 0 0 1px ${a.id === selectedId ? tokens.text : 'transparent'}`,
              }}
            />
          ))}
        </div>
        <ActionButton full onClick={() => navigate('/agents/new')}>
          + PROVISION UNIT
        </ActionButton>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {agents.map((agent) => (
          <RosterRow
            key={agent.id}
            name={agent.name}
            serial={serialOf(agent)}
            status={agent.status}
            selected={agent.id === selectedId}
            compact={compactSidebar}
            onSelect={() => navigate(`/agents/${agent.id}/config`)}
            onDelete={() => void remove(agent)}
            art={<RosterSprite agent={agent} />}
          />
        ))}
        {agents.length === 0 ? (
          <div style={{ padding: 16, ...t.mono(10, 400, 0.1), color: tokens.muted }}>
            NO UNITS — PROVISION ONE TO BEGIN
          </div>
        ) : null}
      </div>

      <div style={{ marginTop: 'auto', padding: '16px 14px' }}>
        <Barcode />
        <div style={{ ...t.mono(9, 400, 0.2), color: tokens.muted, marginTop: 6 }}>
          CONTROL PLANE v{APP_VERSION}
        </div>
      </div>
    </aside>
  );
}

/** Thumbs are never animated — 30 bobbing sprites is noise, not information. */
function RosterSprite({ agent }: { agent: Agent }) {
  return (
    <Sprite
      provider={agent.provider}
      scaffold={agent.harness.scaffold}
      memoryType={agent.memoryType}
      size={48}
    />
  );
}

const NAV = [
  { to: '/', label: 'FLEET' },
  { to: '/settings', label: 'SETTINGS' },
  { to: '/design', label: 'DESIGN' },
] as const;

function Header() {
  const clock = useClock();
  const { pathname } = useLocation();
  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 10,
        background: tokens.bg,
        borderBottom: `1px solid ${tokens.line}`,
        padding: '16px 28px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 24,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, minWidth: 0 }}>
        <div
          style={{
            width: 22,
            height: 22,
            border: `1px solid ${tokens.muted}`,
            flexShrink: 0,
            background: `linear-gradient(45deg, transparent 47%, ${tokens.muted} 47% 53%, transparent 53%), linear-gradient(-45deg, transparent 47%, ${tokens.muted} 47% 53%, transparent 53%)`,
          }}
        />
        <nav style={{ display: 'flex', gap: 16 }}>
          {NAV.map((item) => {
            const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                style={{
                  ...t.mono(10, 700, 0.18),
                  color: active ? tokens.amber : tokens.muted,
                  textDecoration: 'none',
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexShrink: 0 }}>
        <ConnectionBadge />
        <div style={{ width: 1, height: 18, background: tokens.line }} />
        <div style={{ ...t.mono(11, 400, 0.04), color: tokens.muted, fontVariantNumeric: 'tabular-nums' }}>
          {clock}
        </div>
      </div>
    </header>
  );
}

export function Shell() {
  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        width: '100%',
        fontFamily: 'var(--font-display)',
        color: tokens.text,
        background: tokens.bg,
        overflow: 'hidden',
      }}
    >
      <Roster />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
        <Header />
        <Outlet />
      </div>
    </div>
  );
}
