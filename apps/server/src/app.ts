import Fastify from 'fastify';
import cors from '@fastify/cors';
import { APP_VERSION } from '@nauarch/shared';
import { createBus, type Bus } from './bus.js';
import { resolveConfig, type ServerConfig } from './config.js';
import { createDb, defaultDbPath, type Db } from './db/client.js';
import { runMigrations } from './db/migrate.js';
import { ApiError } from './http/errors.js';
import { registerRoutes } from './http/routes.js';
import { registerWs } from './http/ws.js';
import { createOrchestrator, type Orchestrator } from './orchestrator.js';
import { createRepos, type Repos } from './repos/index.js';
import { createRunnerRegistry, type RunnerRegistry } from './runners/registry.js';

export interface BuildOptions {
  dbPath?: string;
  config?: Parameters<typeof resolveConfig>[0];
}

export interface AppContext {
  db: Db;
  repos: Repos;
  bus: Bus;
  config: ServerConfig;
  runners: RunnerRegistry;
  orchestrator: Orchestrator;
}

export async function buildApp(options: BuildOptions = {}) {
  const app = Fastify({ logger: false });

  await app.register(cors, {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  });

  const config = resolveConfig(options.config);
  const db = createDb(options.dbPath ?? defaultDbPath());
  runMigrations(db);
  const repos = createRepos(db);
  const bus = createBus();
  const runners = createRunnerRegistry(config);
  const orchestrator = createOrchestrator({ repos, bus, config, registry: runners });
  const ctx: AppContext = { db, repos, bus, config, runners, orchestrator };

  app.decorate('ctx', ctx);
  // Boot recovery runs here: agents left `active` by a crash are marked
  // unhealthy before the API starts serving.
  orchestrator.start();
  app.addHook('onClose', () => orchestrator.stop());

  app.setErrorHandler((err: unknown, _req, reply) => {
    if (err instanceof ApiError) {
      return reply
        .code(err.statusCode)
        .send({ error: { code: err.code, message: err.message, details: err.details } });
    }
    const fastifyErr = err as { statusCode?: number; code?: string; message?: string };
    if (fastifyErr.statusCode && fastifyErr.statusCode < 500) {
      return reply
        .code(fastifyErr.statusCode)
        .send({ error: { code: fastifyErr.code ?? 'BAD_REQUEST', message: fastifyErr.message } });
    }
    app.log.error(err);
    return reply.code(500).send({ error: { code: 'INTERNAL', message: 'internal server error' } });
  });

  app.get('/api/health', async () => ({ ok: true, version: APP_VERSION }));

  registerRoutes(app, ctx);
  await registerWs(app, bus);

  return app;
}

declare module 'fastify' {
  interface FastifyInstance {
    ctx: AppContext;
  }
}
