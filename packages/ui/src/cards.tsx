// Selection cards (specs/02-design-system.md §4). Three variants share one
// selection language: the inset border swaps to an accent, nothing moves.

import type { CSSProperties, ReactNode } from 'react';
import { STATUS_COLORS, type AgentStatus } from '@nauarch/shared';
import { Panel, StatusMark, type as t } from './primitives.js';
import { tokens } from './tokens.js';

export interface PortraitCardProps {
  /** Corner badge, e.g. `H-01` or `03`. */
  code?: string;
  title: string;
  /** Small mono line under the title. */
  subtitle?: string;
  description?: string;
  art?: ReactNode;
  selected?: boolean;
  /** Selection border; defaults to amber. Provider/memory cards pass their own. */
  accent?: string;
  onSelect?: () => void;
  /**
   * Refusal attached to this choice — e.g. the 409 for a scaffold that cannot
   * execute. Rendered on the card rather than as a toast, because the card is
   * what has to change for the error to clear (spec wu-15).
   */
  error?: string;
}

/** Harness and provider cards: art over name over description, centered. */
export function PortraitCard({
  code,
  title,
  subtitle,
  description,
  art,
  selected,
  accent = tokens.amber,
  onSelect,
  error,
}: PortraitCardProps) {
  return (
    <Panel
      border={error ? STATUS_COLORS.unhealthy : selected ? accent : tokens.line}
      onClick={onSelect}
      padding="16px 12px 13px"
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}
    >
      {code ? (
        <span style={{ position: 'absolute', top: 6, left: 8, ...t.mono(9, 400, 0), color: tokens.muted }}>
          {code}
        </span>
      ) : null}
      {art ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{art}</div>
      ) : null}
      <div style={t.display(12.5, 600)}>{title}</div>
      {subtitle ? (
        <div style={{ ...t.mono(9.5, 400, 0.06), color: tokens.muted }}>{subtitle}</div>
      ) : null}
      {description ? (
        <div style={{ ...t.mono(10, 400, 0), color: tokens.muted, lineHeight: 1.45, textAlign: 'center' }}>
          {description}
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          style={{
            ...t.mono(9.5, 400, 0.06),
            color: STATUS_COLORS.unhealthy,
            lineHeight: 1.45,
            textAlign: 'center',
          }}
        >
          {error}
        </div>
      ) : null}
    </Panel>
  );
}

export interface RowCardProps {
  title: string;
  description?: string;
  art?: ReactNode;
  selected?: boolean;
  accent?: string;
  onSelect?: () => void;
}

/** Memory substrate cards: gem beside name and description. */
export function RowCard({
  title,
  description,
  art,
  selected,
  accent = tokens.amber,
  onSelect,
}: RowCardProps) {
  return (
    <Panel
      border={selected ? accent : tokens.line}
      onClick={onSelect}
      padding={13}
      style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}
    >
      {art ? <div style={{ flexShrink: 0, marginTop: 2, display: 'flex' }}>{art}</div> : null}
      <div style={{ minWidth: 0 }}>
        <div style={{ ...t.display(12.5, 600), marginBottom: 2 }}>{title}</div>
        {description ? (
          <div style={{ ...t.mono(10.5, 400, 0), color: tokens.muted, lineHeight: 1.45 }}>
            {description}
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

export interface RosterRowProps {
  name: string;
  serial: string;
  status: AgentStatus;
  statusCode?: string;
  art?: ReactNode;
  selected?: boolean;
  compact?: boolean;
  onSelect?: () => void;
  onDelete?: () => void;
  style?: CSSProperties;
}

/** Sidebar unit row: sprite thumb, name, serial, status. */
export function RosterRow({
  name,
  serial,
  status,
  statusCode,
  art,
  selected,
  compact,
  onSelect,
  onDelete,
  style,
}: RosterRowProps) {
  return (
    <div
      onClick={onSelect}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: `${compact ? 8 : 11}px 12px`,
        cursor: onSelect ? 'pointer' : undefined,
        background: selected ? tokens.panel2 : 'transparent',
        borderBottom: `1px solid ${tokens.line}`,
        borderLeft: `2px solid ${selected ? tokens.amber : 'transparent'}`,
        position: 'relative',
        ...style,
      }}
    >
      <div
        style={{
          width: 52,
          height: 52,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: tokens.bg,
          border: `1px solid ${tokens.line}`,
        }}
      >
        {art}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            ...t.display(13, 600, 0.02),
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {name}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <span style={{ ...t.mono(9.5, 400, 0.06), color: tokens.muted }}>{serial}</span>
          <StatusMark status={status} size={4} />
          <span style={{ ...t.mono(9.5, 400, 0.08), color: STATUS_COLORS[status] }}>
            {(statusCode ?? status).toUpperCase()}
          </span>
        </div>
      </div>
      {onDelete ? (
        <button
          type="button"
          aria-label={`remove ${name}`}
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          style={{
            background: 'transparent',
            border: 'none',
            color: tokens.muted,
            cursor: 'pointer',
            fontSize: 14,
            padding: '2px 4px',
          }}
        >
          ×
        </button>
      ) : null}
    </div>
  );
}
