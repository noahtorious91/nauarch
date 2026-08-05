import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { App } from './App.js';

describe('App shell', () => {
  it('renders the FLEETCTL header, clock, and offline placeholder', () => {
    const html = renderToString(<App />);
    expect(html).toContain('FLEETCTL');
    expect(html).toContain('agent control plane');
    expect(html).toContain('fleet offline');
    // clock renders an HH:MM:SS value
    expect(html).toMatch(/\d{2}:\d{2}:\d{2}/);
    // server dot starts offline until /api/health responds
    expect(html).toContain('server: offline');
  });
});
