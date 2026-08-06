import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { ServerFrameSchema, type ServerFrame } from '@nauarch/shared';
import { buildApp } from '../app.js';
import { seed } from '../db/seed.js';
import { nowIso } from '../repos/util.js';

type App = Awaited<ReturnType<typeof buildApp>>;

let app: App;
let base: string;

beforeEach(async () => {
  app = await buildApp({ dbPath: ':memory:' });
  seed(app.ctx.db);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const address = app.server.address();
  if (typeof address === 'string' || !address) throw new Error('no port');
  base = `127.0.0.1:${address.port}`;
});

afterEach(async () => {
  await app.close();
});

function connect(): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://${base}/ws`);
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}

function collectFrames(ws: WebSocket, sink: ServerFrame[]): void {
  ws.on('message', (raw) => {
    sink.push(ServerFrameSchema.parse(JSON.parse(String(raw))));
  });
}

const until = async (pred: () => boolean, ms = 2000) => {
  const start = Date.now();
  while (!pred()) {
    if (Date.now() - start > ms) throw new Error('timed out waiting for frames');
    await new Promise((r) => setTimeout(r, 10));
  }
};

describe('/ws', () => {
  it('pushes agent-updated, event, and summary frames on spawn via REST', async () => {
    const ws = await connect();
    const frames: ServerFrame[] = [];
    collectFrames(ws, frames);

    const res = await app.inject({
      method: 'POST',
      url: '/api/agents',
      payload: { name: 'ws-probe' },
    });
    expect(res.statusCode).toBe(201);

    await until(() => frames.some((f) => f.kind === 'summary'));
    const updated = frames.find((f) => f.kind === 'agent-updated');
    const event = frames.find((f) => f.kind === 'event');
    expect(updated && updated.kind === 'agent-updated' && updated.agent.name).toBe('ws-probe');
    expect(event && event.kind === 'event' && event.event.msg).toContain('spawned');
    ws.close();
  });

  it('only pushes log frames for subscribed agents', async () => {
    const ws = await connect();
    const frames: ServerFrame[] = [];
    collectFrames(ws, frames);

    ws.send(JSON.stringify({ kind: 'subscribe-logs', agentId: 'AGT-1042' }));
    await new Promise((r) => setTimeout(r, 50));

    // log line for a non-subscribed agent, then one for the subscribed one
    const { repos, bus } = app.ctx;
    bus.emit('log', repos.logs.append({ agentId: 'AGT-1048', t: nowIso(), lvl: 'info', msg: 'unsubscribed line' }));
    bus.emit('log', repos.logs.append({ agentId: 'AGT-1042', t: nowIso(), lvl: 'info', msg: 'subscribed line' }));

    await until(() => frames.some((f) => f.kind === 'log'));
    const logs = frames.filter((f) => f.kind === 'log');
    expect(logs).toHaveLength(1);
    expect(logs[0]!.kind === 'log' && logs[0]!.entry.msg).toBe('subscribed line');

    // unsubscribe stops the flow
    ws.send(JSON.stringify({ kind: 'unsubscribe-logs', agentId: 'AGT-1042' }));
    await new Promise((r) => setTimeout(r, 50));
    bus.emit('log', repos.logs.append({ agentId: 'AGT-1042', t: nowIso(), lvl: 'info', msg: 'after unsubscribe' }));
    await new Promise((r) => setTimeout(r, 100));
    expect(frames.filter((f) => f.kind === 'log')).toHaveLength(1);
    ws.close();
  });

  it('pushes action frames end-to-end: REST action → event + agent-updated', async () => {
    const ws = await connect();
    const frames: ServerFrame[] = [];
    collectFrames(ws, frames);

    await app.inject({
      method: 'POST',
      url: '/api/agents/AGT-1048/actions',
      payload: { action: 'wake' },
    });

    await until(() => frames.some((f) => f.kind === 'event'));
    const event = frames.find((f) => f.kind === 'event');
    expect(event && event.kind === 'event' && event.event.msg).toBe('manual wake');
    const updated = frames.find((f) => f.kind === 'agent-updated');
    expect(updated && updated.kind === 'agent-updated' && updated.agent.status).toBe('active');
    ws.close();
  });

  it('survives a reconnect', async () => {
    const first = await connect();
    first.close();
    await new Promise((r) => setTimeout(r, 50));

    const second = await connect();
    const frames: ServerFrame[] = [];
    collectFrames(second, frames);
    await app.inject({ method: 'POST', url: '/api/agents', payload: { name: 'reconnect-probe' } });
    await until(() => frames.length > 0);
    second.close();
  });
});
