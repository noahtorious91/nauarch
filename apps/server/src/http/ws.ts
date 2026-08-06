import type { FastifyInstance } from 'fastify';
import websocket from '@fastify/websocket';
import type { WebSocket } from 'ws';
import { ClientFrameSchema, type ServerFrame } from '@nauarch/shared';
import type { Bus } from '../bus.js';

const HEARTBEAT_MS = 30_000;

interface Client {
  socket: WebSocket;
  logSubscriptions: Set<string>;
  alive: boolean;
}

export async function registerWs(app: FastifyInstance, bus: Bus): Promise<void> {
  await app.register(websocket);

  const clients = new Set<Client>();

  const send = (client: Client, frame: ServerFrame) => {
    if (client.socket.readyState === client.socket.OPEN) {
      client.socket.send(JSON.stringify(frame));
    }
  };
  const broadcast = (frame: ServerFrame, filter?: (c: Client) => boolean) => {
    for (const client of clients) {
      if (!filter || filter(client)) send(client, frame);
    }
  };

  const unsubscribers = [
    bus.on('agent-updated', (agent) => broadcast({ kind: 'agent-updated', agent })),
    bus.on('event', (event) => broadcast({ kind: 'event', event })),
    bus.on('summary', (summary) => broadcast({ kind: 'summary', summary })),
    bus.on('log', (entry) =>
      broadcast({ kind: 'log', entry }, (c) => c.logSubscriptions.has(entry.agentId)),
    ),
  ];

  const heartbeat = setInterval(() => {
    for (const client of clients) {
      if (!client.alive) {
        client.socket.terminate();
        clients.delete(client);
        continue;
      }
      client.alive = false;
      client.socket.ping();
    }
  }, HEARTBEAT_MS);

  app.addHook('onClose', () => {
    clearInterval(heartbeat);
    for (const off of unsubscribers) off();
    for (const client of clients) client.socket.close();
    clients.clear();
  });

  app.get('/ws', { websocket: true }, (socket) => {
    const client: Client = { socket, logSubscriptions: new Set(), alive: true };
    clients.add(client);

    socket.on('pong', () => {
      client.alive = true;
    });
    socket.on('message', (raw: Buffer) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw.toString());
      } catch {
        return; // ignore malformed frames
      }
      const frame = ClientFrameSchema.safeParse(parsed);
      if (!frame.success) return;
      if (frame.data.kind === 'subscribe-logs') client.logSubscriptions.add(frame.data.agentId);
      else client.logSubscriptions.delete(frame.data.agentId);
    });
    socket.on('close', () => {
      clients.delete(client);
    });
  });
}
