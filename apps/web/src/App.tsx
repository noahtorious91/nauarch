import { useEffect, useState } from 'react';
import { APP_DISPLAY_NAME } from '@nauarch/shared';
import { formatClock } from './lib/clock.js';

const ACCENT = '#4cd07d';
const RED = '#f25a4e';

function useClock(): string {
  const [clock, setClock] = useState(() => formatClock(new Date()));
  useEffect(() => {
    const id = setInterval(() => setClock(formatClock(new Date())), 1000);
    return () => clearInterval(id);
  }, []);
  return clock;
}

function useServerHealth(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const res = await fetch('/api/health');
        const body: unknown = await res.json();
        if (!cancelled)
          setOk(res.ok && typeof body === 'object' && body !== null && 'ok' in body && body.ok === true);
      } catch {
        if (!cancelled) setOk(false);
      }
    };
    void check();
    const id = setInterval(check, 5000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);
  return ok;
}

export function App() {
  const clock = useClock();
  const serverOk = useServerHealth();
  const dot = serverOk ? ACCENT : RED;

  return (
    <div
      style={{
        height: '100vh',
        width: '100%',
        display: 'grid',
        gridTemplateColumns: '236px 1fr 384px',
        gridTemplateRows: '54px 1fr',
        background: '#0c0d0f',
        color: '#e6e8ea',
        fontFamily: "'IBM Plex Mono', monospace",
        fontSize: 13,
        overflow: 'hidden',
      }}
    >
      <header
        style={{
          gridColumn: '1 / -1',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '0 14px',
          background: '#101216',
          borderBottom: '1px solid #20242b',
          zIndex: 5,
          overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flexShrink: 0 }}>
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: 5,
              border: `1px solid ${ACCENT}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(76,208,125,0.07)',
            }}
          >
            <div
              style={{
                width: 9,
                height: 9,
                background: ACCENT,
                borderRadius: 1,
                transform: 'rotate(45deg)',
              }}
            />
          </div>
          <div style={{ lineHeight: 1.05 }}>
            <div style={{ fontWeight: 700, letterSpacing: '0.12em', fontSize: 13 }}>
              {APP_DISPLAY_NAME}
            </div>
            <div
              style={{
                fontSize: 8.5,
                letterSpacing: '0.16em',
                color: '#5f656e',
                textTransform: 'uppercase',
              }}
            >
              agent control plane
            </div>
          </div>
        </div>

        <div style={{ flex: 1 }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 11, color: '#9aa0a8' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: dot,
                boxShadow: `0 0 7px ${dot}`,
              }}
            />
            <span style={{ letterSpacing: '0.1em', color: dot, fontWeight: 600 }}>
              {serverOk ? 'server: ok' : 'server: offline'}
            </span>
          </div>
          <div style={{ width: 1, height: 18, background: '#24272d' }} />
          <div style={{ fontVariantNumeric: 'tabular-nums', letterSpacing: '0.04em' }}>{clock}</div>
          <div
            style={{
              width: 24,
              height: 24,
              borderRadius: 5,
              background: '#1b1e23',
              border: '1px solid #2a2e35',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 10,
              color: '#9aa0a8',
              flexShrink: 0,
            }}
          >
            OP
          </div>
        </div>
      </header>

      <aside
        style={{ gridRow: 2, background: '#0e0f12', borderRight: '1px solid #20242b' }}
      />

      <main
        style={{
          gridRow: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <span style={{ color: '#5f656e', letterSpacing: '0.16em', fontSize: 11, textTransform: 'uppercase' }}>
          fleet offline
        </span>
      </main>

      <aside
        style={{ gridRow: 2, background: '#0e0f12', borderLeft: '1px solid #20242b' }}
      />
    </div>
  );
}
