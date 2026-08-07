// UNIT RENDER — the honest preview of what DEPLOY will create (spec wu-15).
//
// Everything here is derived from the live draft, never from the stored agent:
// if the rail and the form ever disagree, the rail is the one lying about what
// you are about to deploy.

import {
  MEMORY_TYPES,
  PROVIDERS,
  SCAFFOLDS,
  SCAFFOLD_CHASSIS,
  TOOL_KEYS,
  scheduleSummary,
} from '@nauarch/shared';
import {
  ChevronLadder,
  CornerFrame,
  DialCells,
  SpecRow,
  Sprite,
  TickCells,
  checksumOf,
  tokens,
  type as t,
} from '@nauarch/ui';
import { DRAFT_AGENT_ID, grantedTools, type ConfigDraft } from './draft.js';

export interface RenderRailProps {
  draft: ConfigDraft;
  /** Agent id once deployed; a draft borrows unit `000`. */
  agentId?: string;
  /** Sprite edge = previewPixelScale × 16 (display setting, default 14). */
  pixelScale: number;
  /** Fallback name the server would assign — shown when the field is blank. */
  fallbackName: string;
}

const panelBox: React.CSSProperties = {
  background: tokens.panel,
  border: `1px solid ${tokens.line}`,
  padding: 14,
};

export function RenderRail({ draft, agentId, pixelScale, fallbackName }: RenderRailProps) {
  const scaffold = SCAFFOLD_CHASSIS[draft.scaffold];
  const scaffoldLabel = SCAFFOLDS.find((s) => s.key === draft.scaffold)?.label ?? draft.scaffold;
  const substrate = MEMORY_TYPES[draft.memoryType];
  const provider = PROVIDERS.find((p) => p.key === draft.provider);
  const granted = grantedTools(draft.tools);

  const checksum = checksumOf({
    id: agentId ?? DRAFT_AGENT_ID,
    provider: draft.provider,
    harness: { scaffold: draft.scaffold, sandbox: draft.sandbox },
    memoryType: draft.memoryType,
    temperature: draft.temperature,
    tools: draft.tools,
  });

  const envelope =
    draft.trigger === 'scheduled'
      ? scheduleSummary(draft.schedule)
      : draft.trigger === 'continuous'
        ? 'continuous'
        : 'on-demand';

  return (
    <div
      style={{
        width: 'min(330px, 34%)',
        minWidth: 236,
        position: 'sticky',
        top: 16,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          padding: '0 0 8px',
        }}
      >
        <span style={{ ...t.mono(10, 700, 0.2), color: tokens.text }}>UNIT RENDER</span>
        <span style={{ ...t.mono(9.5, 400, 0.1), color: tokens.muted }}>警告</span>
      </div>

      <div style={panelBox}>
        <CornerFrame>
          <Sprite
            provider={draft.provider}
            scaffold={draft.scaffold}
            memoryType={draft.memoryType}
            size={pixelScale * 16}
            animate
          />
        </CornerFrame>
      </div>

      <div style={{ ...panelBox, borderTop: 'none' }}>
        <div style={{ ...t.display(17, 700, 0.03), lineHeight: 1.1 }}>
          {draft.name.trim() || fallbackName}
        </div>
        <div style={{ ...t.mono(10, 400, 0.1), color: tokens.amber, marginTop: 3 }}>
          {draft.model}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 12 }}>
          <SpecRow
            index="02"
            label="HARNESS CHASSIS"
            value={`${scaffold.code} ${scaffoldLabel.toUpperCase()}`}
          />
          <SpecRow
            index="03"
            label="MEMORY SUBSTRATE"
            value={`${substrate.code} ${substrate.label.toUpperCase()}`}
          />
          <SpecRow
            index="04"
            label="MODEL PROVIDER"
            value={`${(provider?.label ?? draft.provider).toUpperCase()} / ${draft.model}`}
          />
          <SpecRow index="05" label="TEMPERATURE" value={draft.temperature.toFixed(2)} />
          <SpecRow
            index="05"
            label="TOOL GRANTS"
            value={`${String(granted.length).padStart(2, '0')}/${TOOL_KEYS.length}`}
          />
          <SpecRow
            index="06"
            label="DEPLOYMENT"
            value={`${envelope.toUpperCase()} · ×${draft.count}`}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16 }}>
          <ChevronLadder />
          <span
            style={{
              ...t.mono(8.5, 400, 0.12),
              color: tokens.muted,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
            }}
          >
            {checksum}
          </span>
        </div>

        <div style={{ marginTop: 11 }}>
          <TickCells filled={TOOL_KEYS.map((key) => !!draft.tools[key])} />
        </div>
        <div style={{ marginTop: 11 }}>
          <DialCells value={draft.temperature} />
        </div>
      </div>
    </div>
  );
}
