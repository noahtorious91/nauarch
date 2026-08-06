import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  AgentActionSchema,
  AgentIdSchema,
  AgentSchema,
  AgentStatusSchema,
  ProfileSchema,
  PROVIDERS,
  PROVIDER_LIVERIES,
  PROFILE_PRESETS,
  SCAFFOLDS,
  SCAFFOLD_CHASSIS,
  SANDBOXES,
  TOOLS,
  REGIONS,
  MEMORY_TYPES,
  NEUTRAL_LIVERY,
  EXECUTABLE_PROVIDERS,
  EXECUTABLE_SCAFFOLDS,
  SpawnDraftSchema,
} from '@nauarch/shared';
import { ApiError, agentNotFound, parse } from './errors.js';
import type { Ctx } from '../services/agents.js';
import {
  applyAction,
  clearMemory,
  handoffMemory,
  importMemory,
  spawnAgents,
  publishAgent,
} from '../services/agents.js';
import { computeSummary } from '../services/summary.js';

const ListQuerySchema = z.object({
  status: AgentStatusSchema.optional(),
  profile: ProfileSchema.optional(),
  q: z.string().optional(),
});

const PatchBodySchema = AgentSchema.pick({
  name: true,
  claudeMd: true,
  tools: true,
  schedule: true,
  model: true,
  temperature: true,
  memoryType: true,
}).partial();

const ActionBodySchema = z.object({ action: AgentActionSchema });
const BulkActionSchema = z.object({
  ids: z.array(AgentIdSchema).min(1),
  action: AgentActionSchema,
});
const MemoryPutSchema = z.object({ content: z.string() });
const HandoffSchema = z.object({ toId: AgentIdSchema });
const TailQuerySchema = z.object({ n: z.coerce.number().int().min(1).max(1000).default(100) });
const RecentQuerySchema = z.object({ n: z.coerce.number().int().min(1).max(200).default(60) });

export function registerRoutes(app: FastifyInstance, ctx: Ctx): void {
  const { repos } = ctx;

  const mustGet = (id: string) => {
    const agent = repos.agents.get(id);
    if (!agent) throw agentNotFound(id);
    return agent;
  };

  // -- agents -------------------------------------------------------------

  app.get('/api/agents', (req) => {
    const { status, profile, q } = parse(ListQuerySchema, req.query);
    let agents = repos.agents.list({ status, profile });
    if (q) {
      const needle = q.toLowerCase();
      agents = agents.filter(
        (a) => a.name.toLowerCase().includes(needle) || (a.task ?? '').toLowerCase().includes(needle),
      );
    }
    return { agents };
  });

  app.post('/api/agents', async (req, reply) => {
    const draft = parse(SpawnDraftSchema, req.body);
    const agents = spawnAgents(ctx, draft);
    return reply.code(201).send({ agents });
  });

  app.get('/api/agents/:id', (req) => {
    const { id } = req.params as { id: string };
    return { agent: mustGet(id) };
  });

  app.patch('/api/agents/:id', (req) => {
    const { id } = req.params as { id: string };
    mustGet(id);
    const patch = parse(PatchBodySchema, req.body);
    const agent = repos.agents.update(id, patch)!;
    publishAgent(ctx, agent);
    return { agent };
  });

  app.delete('/api/agents/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const agent = mustGet(id);
    const { force } = parse(z.object({ force: z.coerce.boolean().default(false) }), req.query);
    if (agent.status === 'active' && !force) {
      throw new ApiError('AGENT_ACTIVE', 409, `${agent.name} is active; stop it first or pass ?force=1`);
    }
    repos.agents.remove(id);
    ctx.bus.emit(
      'event',
      repos.events.append({
        t: new Date().toISOString(),
        agentId: id,
        agentName: agent.name,
        kind: 'action',
        msg: 'removed',
        lvl: 'warn',
      }),
    );
    return reply.code(204).send();
  });

  // -- actions ------------------------------------------------------------

  app.post('/api/agents/:id/actions', (req) => {
    const { id } = req.params as { id: string };
    const { action } = parse(ActionBodySchema, req.body);
    return { agent: applyAction(ctx, id, action) };
  });

  app.post('/api/agents/actions', (req) => {
    const { ids, action } = parse(BulkActionSchema, req.body);
    const results = ids.map((id) => {
      try {
        return { id, ok: true as const, agent: applyAction(ctx, id, action) };
      } catch (err) {
        if (err instanceof ApiError) {
          return { id, ok: false as const, error: { code: err.code, message: err.message } };
        }
        throw err;
      }
    });
    return { results };
  });

  // -- logs & memory ------------------------------------------------------

  app.get('/api/agents/:id/logs', (req) => {
    const { id } = req.params as { id: string };
    mustGet(id);
    const { n } = parse(TailQuerySchema, req.query);
    return { entries: repos.logs.tail(id, n) };
  });

  app.get('/api/agents/:id/memory', (req) => {
    const { id } = req.params as { id: string };
    return { memory: mustGet(id).memory };
  });

  app.put('/api/agents/:id/memory', (req) => {
    const { id } = req.params as { id: string };
    const { content } = parse(MemoryPutSchema, req.body);
    return { agent: importMemory(ctx, id, content) };
  });

  app.delete('/api/agents/:id/memory', (req) => {
    const { id } = req.params as { id: string };
    return { agent: clearMemory(ctx, id) };
  });

  app.get('/api/agents/:id/memory/history', (req) => {
    const { id } = req.params as { id: string };
    mustGet(id);
    return { history: repos.memory.history(id) };
  });

  app.post('/api/agents/:id/handoff', (req) => {
    const { id } = req.params as { id: string };
    const { toId } = parse(HandoffSchema, req.body);
    return handoffMemory(ctx, id, toId);
  });

  // -- fleet & catalogs ---------------------------------------------------

  app.get('/api/fleet/summary', () => ({ summary: computeSummary(repos) }));

  app.get('/api/fleet/events', (req) => {
    const { n } = parse(RecentQuerySchema, req.query);
    return { events: repos.events.recent(n) };
  });

  app.get('/api/catalogs', () => ({
    providers: PROVIDERS,
    executableProviders: EXECUTABLE_PROVIDERS,
    providerLiveries: PROVIDER_LIVERIES,
    scaffolds: SCAFFOLDS,
    executableScaffolds: EXECUTABLE_SCAFFOLDS,
    scaffoldChassis: SCAFFOLD_CHASSIS,
    sandboxes: SANDBOXES,
    tools: TOOLS,
    regions: REGIONS,
    presets: PROFILE_PRESETS,
    memoryTypes: MEMORY_TYPES,
    neutralLivery: NEUTRAL_LIVERY,
  }));
}
