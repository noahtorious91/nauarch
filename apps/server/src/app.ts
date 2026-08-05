import Fastify from 'fastify';
import cors from '@fastify/cors';
import { APP_VERSION } from '@nauarch/shared';

export async function buildApp() {
  const app = Fastify({ logger: false });

  await app.register(cors, {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  });

  app.get('/api/health', async () => ({ ok: true, version: APP_VERSION }));

  return app;
}
