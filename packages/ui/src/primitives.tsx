// Design-system primitives (specs/02-design-system.md §4). Measurements come
// from design/configurator/extracted/template.html.
//
// No hex literals here — every color is a token or catalog data. The lint rule
// in eslint.config.js enforces that.

import type { CSSProperties, ReactNode } from 'react';
import { STATUS_COLORS, type AgentStatus } from '@nauarch/shared';
import { chamfer, font, tokens, wash } from './tokens.js';

const mono = (size: number, weight: number, spacing: number): CSSProperties => ({
  font: `${weight} ${size}px ${font.mono}`,
  letterSpacing: `${spacing}em`,
});

const display = (size: number, weight: number, spacing = 0.04): CSSProperties => ({
  font: `${weight} ${size}px ${font.display}`,
  letterSpacing: `${spacing}em`,
  textTransform: 'uppercase',
});

export const type = { mono, display };

// ---------------------------------------------------------------------------

export interface PanelProps {
  children?: ReactNode;
  /** Border color; defaults to the hairline token. Selection swaps this. */
  border?: string;
  /** Chamfered corners. Off for square-edged stacked panels. */
  chamfered?: boolean;
  padding?: number | string;
  style?: CSSProperties;
  onClick?: () => void;
  title?: string;
}

/**
 * The base surface. Selection is expressed by swapping the inset border color,
 * which never changes layout — so selecting cannot reflow a grid.
 */
export function Panel({
  children,
  border = tokens.line,
  chamfered = true,
  padding = 14,
  style,
  onClick,
  title,
}: PanelProps) {
  return (
    <div
      title={title}
      onClick={onClick}
      style={{
        background: tokens.panel,
        padding,
        clipPath: chamfered ? chamfer.panel : undefined,
        boxShadow: chamfered ? `inset 0 0 0 1px ${border}` : undefined,
        border: chamfered ? undefined : `1px solid ${border}`,
        cursor: onClick ? 'pointer' : undefined,
        position: 'relative',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------

export interface SectionHeaderProps {
  /** Two-digit index, rendered amber. */
  index: string;
  label: string;
  /** Right-aligned muted hint after the rule. */
  hint?: string;
  /** Renders as a button with a trailing [ + ] / [ − ] marker. */
  onToggle?: () => void;
  open?: boolean;
}

/** `01  DESIGNATION BRIEF ────────────────  FRAME + MOUNT` */
export function SectionHeader({ index, label, hint, onToggle, open }: SectionHeaderProps) {
  const content = (
    <>
      <span style={{ ...mono(10, 700, 0.2), color: tokens.amber, whiteSpace: 'nowrap' }}>
        {index}
      </span>
      <span style={{ ...mono(11, 700, 0.2), color: tokens.text, whiteSpace: 'nowrap' }}>
        {label}
      </span>
      <span style={{ flex: '1 1 24px', minWidth: 24, height: 1, background: tokens.line }} />
      {hint ? (
        <span
          style={{ ...mono(9.5, 400, 0.1), color: tokens.muted, whiteSpace: 'nowrap', flex: '0 0 auto' }}
        >
          {hint}
        </span>
      ) : null}
      {onToggle ? (
        <span style={{ ...mono(10, 400, 0), color: tokens.muted }}>{open ? '[ − ]' : '[ + ]'}</span>
      ) : null}
    </>
  );

  const layout: CSSProperties = {
    display: 'flex',
    alignItems: 'baseline',
    gap: 10,
    minWidth: 0,
    marginBottom: 8,
  };

  return onToggle ? (
    <button
      type="button"
      onClick={onToggle}
      style={{ ...layout, width: '100%', background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}
    >
      {content}
    </button>
  ) : (
    <div style={layout}>{content}</div>
  );
}

// ---------------------------------------------------------------------------

export interface StatusPillProps {
  status: AgentStatus;
  /** Uppercase code; defaults to the status name. */
  code?: string;
}

export function StatusPill({ status, code }: StatusPillProps) {
  const color = STATUS_COLORS[status];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 7,
        ...mono(10, 700, 0.14),
        color,
        padding: '7px 11px',
        border: `1px solid ${tokens.line}`,
      }}
    >
      <span style={{ width: 5, height: 5, background: color }} />
      {(code ?? status).toUpperCase()}
    </span>
  );
}

/** The 4–5px solid square used wherever a full pill is too heavy. */
export function StatusMark({ status, size = 5 }: { status: AgentStatus; size?: number }) {
  return (
    <span
      style={{ width: size, height: size, background: STATUS_COLORS[status], flexShrink: 0 }}
      aria-label={status}
    />
  );
}

// ---------------------------------------------------------------------------

export interface ActionButtonProps {
  children: ReactNode;
  onClick?: () => void;
  /** Amber fill (default) vs a hairline outline for secondary actions. */
  variant?: 'primary' | 'ghost';
  disabled?: boolean;
  full?: boolean;
  style?: CSSProperties;
  title?: string;
  type?: 'button' | 'submit';
}

export function ActionButton({
  children,
  onClick,
  variant = 'primary',
  disabled,
  full,
  style,
  title,
  type: buttonType = 'button',
}: ActionButtonProps) {
  const primary = variant === 'primary';
  return (
    <button
      type={buttonType}
      title={title}
      disabled={disabled}
      onClick={onClick}
      style={{
        ...mono(11, 700, 0.14),
        background: primary ? tokens.amber : 'transparent',
        color: primary ? tokens.onAmber : tokens.text,
        border: primary ? 'none' : `1px solid ${tokens.line}`,
        padding: '11px 20px',
        width: full ? '100%' : undefined,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        clipPath: chamfer.button,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------

export interface ToolChipProps {
  label: string;
  active: boolean;
  onToggle?: () => void;
}

/** `■ BASH` when granted, `□ BASH` when not. */
export function ToolChip({ label, active, onToggle }: ToolChipProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      style={{
        ...mono(11, 400, 0.06),
        padding: '7px 12px',
        cursor: onToggle ? 'pointer' : 'default',
        background: active ? wash.amber : 'transparent',
        color: active ? tokens.amber : tokens.muted,
        border: `1px solid ${active ? tokens.amber : tokens.line}`,
      }}
    >
      {(active ? '■ ' : '□ ') + label.toUpperCase()}
    </button>
  );
}

export interface ChoiceChipProps {
  label: string;
  selected: boolean;
  onSelect?: () => void;
  /** Selection border/text color; defaults to amber. */
  accent?: string;
  title?: string;
}

/**
 * One-of-N chip. Same box as `ToolChip` without the ■/□ — a tool grant is a
 * toggle and says so, a choice is exclusive and does not.
 */
export function ChoiceChip({ label, selected, onSelect, accent = tokens.amber, title }: ChoiceChipProps) {
  return (
    <button
      type="button"
      title={title}
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      style={{
        ...mono(11, selected ? 700 : 400, 0.06),
        padding: '7px 12px',
        cursor: onSelect ? 'pointer' : 'default',
        background: selected ? wash.amber : 'transparent',
        color: selected ? accent : tokens.muted,
        border: `1px solid ${selected ? accent : tokens.line}`,
        whiteSpace: 'nowrap',
      }}
    >
      {label.toUpperCase()}
    </button>
  );
}

/** Labelled row of chips — the configurator's stand-in for a `<select>`. */
export function ChoiceRow({
  label,
  children,
  style,
}: {
  label?: ReactNode;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div style={style}>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <div role="radiogroup" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export interface SpecRowProps {
  index?: string;
  label: string;
  value: ReactNode;
}

export function SpecRow({ index, label, value }: SpecRowProps) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 10,
        ...mono(10, 400, 0),
        borderBottom: `1px dotted ${tokens.line}`,
        paddingBottom: 4,
      }}
    >
      <span style={{ display: 'flex', gap: 6, color: tokens.muted, letterSpacing: '0.1em', minWidth: 0 }}>
        {index ? <span style={{ color: tokens.amber }}>{index}</span> : null}
        {label}
      </span>
      <span style={{ color: tokens.text, textAlign: 'right' }}>{value}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------

/** Four L-brackets over a grid — wraps any sprite render. */
export function CornerFrame({
  children,
  style,
}: {
  children?: ReactNode;
  style?: CSSProperties;
}) {
  const bracket = (pos: CSSProperties, borders: CSSProperties): CSSProperties => ({
    position: 'absolute',
    width: 12,
    height: 12,
    ...pos,
    ...borders,
  });
  const line = `1px solid ${tokens.muted}`;
  return (
    <div
      style={{
        width: '100%',
        aspectRatio: '1',
        background: tokens.bg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        backgroundImage: `linear-gradient(${tokens.panel3} 1px, transparent 1px), linear-gradient(90deg, ${tokens.panel3} 1px, transparent 1px)`,
        backgroundSize: '26px 26px',
        ...style,
      }}
    >
      <div style={bracket({ top: 8, left: 8 }, { borderTop: line, borderLeft: line })} />
      <div style={bracket({ top: 8, right: 8 }, { borderTop: line, borderRight: line })} />
      <div style={bracket({ bottom: 8, left: 8 }, { borderBottom: line, borderLeft: line })} />
      <div style={bracket({ bottom: 8, right: 8 }, { borderBottom: line, borderRight: line })} />
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Instrument strip — the render panel's gauges.

export function ChevronLadder({ opacities = [0.25, 0.45, 0.65, 0.85, 1] }: { opacities?: number[] }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
      {opacities.map((op, i) => (
        <span
          key={i}
          style={{
            display: 'block',
            width: 6,
            height: 12,
            background: tokens.text,
            clipPath: 'polygon(0 0,55% 50%,0 100%,45% 100%,100% 50%,45% 0)',
            opacity: op,
          }}
        />
      ))}
    </div>
  );
}

/** One cell per tool; filled when granted. */
export function TickCells({ filled }: { filled: readonly boolean[] }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
      {filled.map((on, i) => (
        <span
          key={i}
          style={{
            display: 'block',
            flex: 1,
            height: 6,
            border: `1px solid ${tokens.muted}`,
            background: on ? tokens.text : 'transparent',
          }}
        />
      ))}
    </div>
  );
}

/** Ten overlapping circles; the one at `value` (0–1) lights amber. */
export function DialCells({ value, count = 10 }: { value: number; count?: number }) {
  const active = Math.round(value * (count - 1));
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          style={{
            display: 'block',
            width: 14,
            height: 14,
            borderRadius: '50%',
            border: `1px solid ${i === active ? tokens.amber : tokens.muted}`,
            background: i === active ? tokens.amber : 'transparent',
            marginRight: -5,
          }}
        />
      ))}
    </div>
  );
}

/** The sidebar footer's barcode rule. */
export function Barcode({ height = 26 }: { height?: number }) {
  return (
    <div
      style={{
        height,
        opacity: 0.5,
        background: `repeating-linear-gradient(90deg, ${tokens.text} 0 1px, transparent 1px 3px, ${tokens.text} 3px 5px, transparent 5px 6px, ${tokens.text} 6px 9px, transparent 9px 11px)`,
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Inputs

const fieldStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  background: tokens.panel,
  border: `1px solid ${tokens.line}`,
  color: tokens.text,
  padding: 11,
  ...mono(12, 400, 0),
};

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} style={{ ...fieldStyle, ...props.style }} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} style={{ ...fieldStyle, resize: 'vertical', ...props.style }} />;
}

/** Amber range slider — used for temperature. */
export function Slider(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      type="range"
      style={{ width: '100%', accentColor: tokens.amber, ...props.style }}
    />
  );
}

/** Muted uppercase field label. */
export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <div style={{ ...mono(11, 400, 0.14), color: tokens.muted, marginBottom: 8 }}>{children}</div>
  );
}
