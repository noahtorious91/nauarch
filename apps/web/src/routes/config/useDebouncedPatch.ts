// Debounced write-back for an existing agent (spec wu-15).
//
// The local draft is authoritative while the operator types; the server is
// authoritative once it answers. A successful PATCH is not copied back into
// the draft — the WS `agent-updated` frame updates the store, the diff against
// the draft empties, and nothing re-renders from under the cursor. That is the
// whole anti-flicker design. A rejected PATCH reverts the draft to the agent
// and surfaces the envelope.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Agent } from '@nauarch/shared';
import { ApiError } from '../../lib/api.js';
import type { FleetStore } from '../../store/fleet.js';
import {
  configPatchOf,
  draftFromAgent,
  isEmptyPatch,
  type ConfigDraft,
  type DraftAction,
} from './draft.js';

export const PATCH_DEBOUNCE_MS = 400;

export interface DebouncedPatch {
  /** Edits are typed but not yet acknowledged. */
  saving: boolean;
  /** Unsaved local edits exist (either waiting out the debounce or in flight). */
  dirty: boolean;
  error: ApiError | null;
  clearError(): void;
  /** Send immediately — used before an action that must run against saved config. */
  flush(): Promise<void>;
}

export function useDebouncedPatch(
  agent: Agent | null,
  draft: ConfigDraft,
  dispatch: (action: DraftAction) => void,
  store: FleetStore,
  delayMs: number = PATCH_DEBOUNCE_MS,
): DebouncedPatch {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  // Refs so `flush` never closes over a stale draft/agent.
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const agentRef = useRef(agent);
  agentRef.current = agent;

  const dirty = agent !== null && !isEmptyPatch(configPatchOf(draft, agent));

  const flush = useCallback(async () => {
    const current = agentRef.current;
    if (!current) return;
    const patch = configPatchOf(draftRef.current, current);
    if (isEmptyPatch(patch)) return;
    setSaving(true);
    try {
      // Adopt the answer immediately: waiting for the WS frame would leave the
      // diff non-empty and the debounce would fire again on the next edit.
      store.applyAgent(await store.api.patchAgent(current.id, patch));
      setError(null);
    } catch (err) {
      const failed = agentRef.current;
      if (failed) dispatch({ type: 'reset', draft: draftFromAgent(failed) });
      setError(
        err instanceof ApiError ? err : new ApiError('NETWORK', 0, (err as Error).message),
      );
    } finally {
      setSaving(false);
    }
  }, [store, dispatch]);

  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => void flush(), delayMs);
    return () => clearTimeout(timer);
    // `draft` and `agent` are the debounce inputs: any further edit restarts
    // the clock, and the agent arriving back from the server ends it.
  }, [dirty, draft, agent, delayMs, flush]);

  return { saving, dirty, error, clearError: () => setError(null), flush };
}
