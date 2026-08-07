// Mutation client for the WU-03 REST API.
//
// Reads go through the fleet store (REST hydrate + WS frames); this is only
// for writes. Every failure arrives as the server's typed envelope
// `{ error: { code, message, details } }` and is re-thrown as `ApiError`, so a
// surface can branch on `code` — e.g. rendering SCAFFOLD_NOT_EXECUTABLE on the
// chassis card rather than as a toast.

import type { Agent, AgentAction, AgentConfigPatch, SpawnDraft } from '@nauarch/shared';

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiClient {
  createAgents(draft: SpawnDraft): Promise<Agent[]>;
  patchAgent(id: string, patch: AgentConfigPatch): Promise<Agent>;
  deleteAgent(id: string, force?: boolean): Promise<void>;
  act(id: string, action: AgentAction): Promise<Agent>;
}

export interface ApiClientOptions {
  apiBase?: string;
  fetchImpl?: typeof fetch;
}

export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const base = options.apiBase ?? '';
  const doFetch = options.fetchImpl ?? globalThis.fetch.bind(globalThis);

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await doFetch(`${base}/api${path}`, {
      ...init,
      headers: init?.body ? { 'content-type': 'application/json' } : undefined,
    });
    if (res.status === 204) return undefined as T;

    let body: unknown;
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
    if (!res.ok) {
      const envelope = (body as { error?: { code?: string; message?: string; details?: unknown } })
        ?.error;
      throw new ApiError(
        envelope?.code ?? 'UNKNOWN',
        res.status,
        envelope?.message ?? `request failed (${res.status})`,
        envelope?.details,
      );
    }
    return body as T;
  }

  return {
    async createAgents(draft) {
      const { agents } = await request<{ agents: Agent[] }>('/agents', {
        method: 'POST',
        body: JSON.stringify(draft),
      });
      return agents;
    },
    async patchAgent(id, patch) {
      const { agent } = await request<{ agent: Agent }>(`/agents/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      return agent;
    },
    async deleteAgent(id, force = false) {
      await request<void>(`/agents/${id}${force ? '?force=1' : ''}`, { method: 'DELETE' });
    },
    async act(id, action) {
      const { agent } = await request<{ agent: Agent }>(`/agents/${id}/actions`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      return agent;
    },
  };
}
