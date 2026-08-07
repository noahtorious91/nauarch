// The agent configurator (spec wu-15) — the single place an agent is created
// and configured. `/agents/new` holds a draft client-side until DEPLOY;
// `/agents/:id/config` edits a live agent through debounced PATCHes. Both
// render the same page, because they are the same act.

import { useEffect, useReducer, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { STATUS_COLORS, actionTransition, type Agent } from '@nauarch/shared';
import { ActionButton, Panel, StatusPill, serialOf, tokens, type as t } from '@nauarch/ui';
import { ApiError } from '../../lib/api.js';
import { useSettings } from '../../lib/settings.js';
import { useAgent, useAgents, useFleet, useStore } from '../../store/context.js';
import {
  BLANK_DRAFT,
  DRAFT_AGENT_ID,
  draftFromAgent,
  draftReducer,
  draftStash,
  isDirtyDraft,
  spawnDraftOf,
  type ConfigDraft,
} from './draft.js';
import { RenderRail } from './RenderRail.js';
import {
  BriefSection,
  ChassisSection,
  EnvelopeSection,
  ProviderSection,
  RuntimeSection,
  SubstrateSection,
} from './sections.js';
import { useDebouncedPatch } from './useDebouncedPatch.js';

/** Which card a 409 belongs on — the control that has to change to clear it. */
interface CardErrors {
  scaffold?: string;
  provider?: string;
}

export function Configurator({ agent }: { agent: Agent | null }) {
  const isNew = agent === null;
  const store = useStore();
  const navigate = useNavigate();
  const agents = useAgents();
  const settings = useSettings();

  const [draft, dispatch] = useReducer(draftReducer, undefined, () =>
    agent ? draftFromAgent(agent) : (draftStash.read() ?? BLANK_DRAFT),
  );
  const [advancedOpen, setAdvancedOpen] = useState<boolean | null>(null);
  const [cardErrors, setCardErrors] = useState<CardErrors>({});
  const [pageError, setPageError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const patch = useDebouncedPatch(agent, draft, dispatch, store);

  // A client-side draft has to survive navigating away and back inside the app
  // (spec wu-15); only leaving the tab warns.
  useEffect(() => {
    if (isNew) draftStash.write(draft);
  }, [isNew, draft]);

  useEffect(() => {
    if (!isNew || !isDirtyDraft(draft)) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isNew, draft]);

  // The refusal is about this choice; changing the choice retires it.
  useEffect(() => {
    setCardErrors({});
  }, [draft.scaffold, draft.provider]);

  const fallbackName = `${draft.profile}-agent`;
  const serial = serialOf({
    id: agent?.id ?? DRAFT_AGENT_ID,
    provider: draft.provider,
    harness: { scaffold: draft.scaffold, sandbox: draft.sandbox },
    memoryType: draft.memoryType,
    temperature: draft.temperature,
    tools: draft.tools,
  });

  function surface(err: unknown): void {
    if (err instanceof ApiError) {
      if (err.code === 'SCAFFOLD_NOT_EXECUTABLE') return setCardErrors({ scaffold: err.message });
      if (err.code === 'PROVIDER_NOT_EXECUTABLE') return setCardErrors({ provider: err.message });
      return setPageError(`${err.code} · ${err.message}`);
    }
    setPageError((err as Error).message);
  }

  async function onPrimary(): Promise<void> {
    setBusy(true);
    setCardErrors({});
    setPageError(null);
    try {
      if (isNew) {
        const created = await store.api.createAgents(spawnDraftOf(draft));
        draftStash.clear();
        await store.hydrate();
        const first = created[0];
        if (first) navigate(`/agents/${first.id}/config`);
      } else {
        // Wake the configuration on screen, not the one from before the edit.
        await patch.flush();
        store.applyAgent(await store.api.act(agent.id, 'wake'));
      }
    } catch (err) {
      surface(err);
    } finally {
      setBusy(false);
    }
  }

  const wakeable = agent === null || actionTransition(agent.status, 'wake') !== null;

  return (
    <div style={{ width: '100%' }}>
      <header
        style={{
          borderBottom: `1px solid ${tokens.line}`,
          padding: '16px 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 24,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ ...t.mono(9.5, 400, 0.22), color: tokens.muted, marginBottom: 4 }}>
            CONTROL PLANE / {isNew ? 'PROVISION UNIT' : 'UNIT CONFIG'} / {serial}
          </div>
          <input
            aria-label="unit name"
            value={draft.name}
            placeholder={fallbackName}
            onChange={(e) => dispatch({ type: 'set', patch: { name: e.target.value } })}
            style={{
              ...t.display(26, 700, 0.01),
              background: 'transparent',
              border: 'none',
              color: tokens.text,
              padding: 0,
              width: 420,
              maxWidth: '100%',
            }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
          <SyncNote isNew={isNew} saving={patch.saving} dirty={patch.dirty} error={patch.error} />
          {agent ? <StatusPill status={agent.status} /> : <StagedPill />}
          <ActionButton
            onClick={() => void onPrimary()}
            disabled={busy || !wakeable}
            title={
              isNew
                ? 'create this unit'
                : wakeable
                  ? 'start a run with this configuration'
                  : `already ${agent.status}`
            }
          >
            {isNew ? 'DEPLOY ▸' : 'WAKE ▸'}
          </ActionButton>
        </div>
      </header>

      {pageError ? (
        <div style={{ padding: '14px 28px 0' }}>
          <Panel border={STATUS_COLORS.unhealthy} padding={12}>
            <div role="alert" style={{ ...t.mono(10.5, 400, 0.06), color: STATUS_COLORS.unhealthy }}>
              {pageError}
            </div>
          </Panel>
        </div>
      ) : null}

      <div
        style={{
          display: 'flex',
          gap: 26,
          padding: '26px 28px 60px',
          maxWidth: 1500,
          margin: '0 auto',
          alignItems: 'flex-start',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 26 }}>
          <BriefSection draft={draft} dispatch={dispatch} />
          <ChassisSection draft={draft} dispatch={dispatch} error={cardErrors.scaffold} />
          <SubstrateSection draft={draft} dispatch={dispatch} />
          <ProviderSection draft={draft} dispatch={dispatch} error={cardErrors.provider} />
          <RuntimeSection
            draft={draft}
            dispatch={dispatch}
            open={advancedOpen ?? settings.showAdvancedByDefault}
            onToggle={() => setAdvancedOpen((open) => !(open ?? settings.showAdvancedByDefault))}
            showTools={settings.enableToolsSection}
          />
          <EnvelopeSection
            draft={draft}
            dispatch={dispatch}
            isNew={isNew}
            agents={agents}
          />
        </div>

        <RenderRail
          draft={draft}
          agentId={agent?.id}
          pixelScale={settings.previewPixelScale}
          fallbackName={fallbackName}
        />
      </div>
    </div>
  );
}

function StagedPill() {
  // There is no `draft` status in the domain — nothing is persisted until
  // DEPLOY — so this is deliberately not a StatusPill.
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 7,
        ...t.mono(10, 700, 0.14),
        color: tokens.muted,
        padding: '7px 11px',
        border: `1px solid ${tokens.line}`,
      }}
    >
      <span style={{ width: 5, height: 5, background: tokens.muted }} />
      STAGED
    </span>
  );
}

function SyncNote({
  isNew,
  saving,
  dirty,
  error,
}: {
  isNew: boolean;
  saving: boolean;
  dirty: boolean;
  error: ApiError | null;
}) {
  const label = isNew
    ? 'NOT DEPLOYED'
    : error
      ? `REJECTED · ${error.message}`
      : saving
        ? 'SAVING…'
        : dirty
          ? 'UNSAVED'
          : 'SYNCED';
  return (
    <span
      style={{
        ...t.mono(9.5, 400, 0.14),
        color: error ? STATUS_COLORS.unhealthy : tokens.muted,
        maxWidth: 320,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Routes

export function NewAgentRoute() {
  return <Configurator agent={null} />;
}

export function AgentConfigRoute() {
  const { id } = useParams();
  const agent = useAgent(id);
  const known = useFleet((s) => s.order.length > 0);

  // Remount per agent: switching units in the roster starts a clean draft
  // rather than carrying the previous unit's edits across.
  if (agent) return <Configurator key={agent.id} agent={agent} />;

  return (
    <div style={{ padding: '26px 28px', maxWidth: 1500, margin: '0 auto', width: '100%' }}>
      <div style={{ ...t.mono(11, 400, 0.14), color: tokens.muted }}>
        {known ? `NO SUCH UNIT · ${id ?? ''}` : 'LOADING UNIT…'}
      </div>
    </div>
  );
}

export type { ConfigDraft };
