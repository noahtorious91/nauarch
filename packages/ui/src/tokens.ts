// The design system's single source of color and shape
// (specs/02-design-system.md §1–3).
//
// THIS IS THE ONLY FILE IN THE UI ALLOWED TO CONTAIN HEX LITERALS.
// An ESLint rule (see eslint.config.js) rejects them everywhere else — if you
// need a color, add it here and reference the token. Palettes that belong to
// the domain (provider liveries, memory gem colors, status colors) live in
// @nauarch/shared as catalog data and are re-exported through this module.

export const tokens = {
  /** page ground */
  bg: '#000000',
  /** cards, inputs, sidebar */
  panel: '#0a0a0a',
  /** selected roster row */
  panel2: '#111111',
  /** grid lines inside a render frame */
  panel3: '#1a1a1a',
  /** every hairline border and divider */
  line: '#2a2a2a',
  /** primary text */
  text: '#f4f4f2',
  /** secondary labels, codes, hints — see the contrast rule below */
  muted: '#6f6f6b',
  /** accent: selection, primary action, section index. NEVER a status. */
  amber: '#f5b301',
  /** link hover */
  amberBright: '#ffd45e',
  /** text on an amber fill */
  onAmber: '#000000',
  /** the black gap between sprite plates — drawn, not stroked */
  spriteSeam: '#000000',
} as const;

/** Translucent overlays. Kept here so every color in the UI has one home. */
export const wash = {
  /** active tool chip fill — amber at 12% */
  amber: 'rgba(245, 179, 1, 0.12)',
  /** gem top-left highlight */
  gemLit: 'rgba(255, 255, 255, 0.5)',
  /** gem bottom-right shade */
  gemShade: 'rgba(0, 0, 0, 0.35)',
} as const;

export type TokenName = keyof typeof tokens;

/** Chamfer for panels (10px) and the tighter one buttons use (8px). */
export const chamfer = {
  panel: 'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))',
  button: 'polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px))',
} as const;

export const font = {
  /** Display: agent names, card titles, headings. Always uppercase. */
  display: "'Chakra Petch', system-ui, sans-serif",
  /** Everything else: labels, codes, metrics, log lines, inputs, buttons. */
  mono: "'JetBrains Mono', monospace",
} as const;

/**
 * `muted` on `bg` is ≈4.0:1 — below AA for body text. Permitted only for
 * secondary labels at or above this size, in mono, and never as the sole
 * carrier of meaning (specs/02-design-system.md §2).
 */
export const MUTED_MIN_PX = 9;

/** Keyframe names defined in global.css. All are decorative. */
export const anim = {
  blink: 'pxBlink 3.4s ease-in-out infinite',
  bob: 'pxBob 3.4s ease-in-out infinite',
  glow: 'pxGlow 2.2s ease-in-out infinite',
  scanline: 'scanline 6s linear infinite',
} as const;

/** Every token as a CSS custom property, so stylesheets and inline styles agree. */
export const cssVariables: Readonly<Record<string, string>> = {
  '--bg': tokens.bg,
  '--panel': tokens.panel,
  '--panel2': tokens.panel2,
  '--panel3': tokens.panel3,
  '--line': tokens.line,
  '--text': tokens.text,
  '--muted': tokens.muted,
  '--amber': tokens.amber,
  '--amber-bright': tokens.amberBright,
  '--on-amber': tokens.onAmber,
  '--chamfer': chamfer.panel,
  '--chamfer-button': chamfer.button,
  '--font-display': font.display,
  '--font-mono': font.mono,
};

/** `:root { … }` text, used by global.css generation and asserted in tests. */
export function cssVariableBlock(): string {
  const body = Object.entries(cssVariables)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');
  return `:root {\n${body}\n}`;
}
