import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MEMORY_TYPES, PROVIDER_LIVERIES, STATUS_COLORS } from '@nauarch/shared';
import { cssVariableBlock, cssVariables, tokens } from './tokens.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const globalCss = fs.readFileSync(path.join(here, 'global.css'), 'utf8');

describe('tokens ↔ global.css', () => {
  it('declares every token as a custom property with the same value', () => {
    for (const [name, value] of Object.entries(cssVariables)) {
      const declared = new RegExp(`${name}:\\s*([^;]+);`).exec(globalCss);
      expect(declared, `${name} missing from global.css`).not.toBeNull();
      expect(declared![1]!.trim(), `${name} differs`).toBe(value);
    }
  });

  it('emits a :root block matching what global.css declares', () => {
    const block = cssVariableBlock();
    expect(block.startsWith(':root {')).toBe(true);
    for (const name of Object.keys(cssVariables)) expect(block).toContain(`${name}:`);
  });
});

describe('token hygiene', () => {
  it('every token is a valid color or shape value', () => {
    for (const [name, value] of Object.entries(tokens)) {
      expect(value, name).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('amber is the accent and is never used as a status color', () => {
    expect(tokens.amber).toBe('#f5b301');
    expect(Object.values(STATUS_COLORS)).not.toContain(tokens.amber);
  });

  it('the anthropic livery and the graph gem intentionally reuse the accent', () => {
    // Shared hues are safe because roles never overlap: liveries appear only
    // in multi-facet sprites, gems only as small inlays, and the accent only
    // as selection or primary action (specs/02-design-system.md §3).
    expect(PROVIDER_LIVERIES.anthropic.palette.H).toBe(tokens.amber);
    expect(MEMORY_TYPES.graph.gemColor).toBe(tokens.amber);
  });
});

describe('global.css', () => {
  it('defines all four keyframes and disables them under reduced motion', () => {
    for (const name of ['pxBlink', 'pxBob', 'pxGlow', 'scanline']) {
      expect(globalCss).toContain(`@keyframes ${name}`);
    }
    expect(globalCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(globalCss).toMatch(/animation-duration:\s*0\.001ms\s*!important/);
  });

  it('routes all data entry through the mono face', () => {
    expect(globalCss).toMatch(/input,\s*\n\s*textarea,\s*\n\s*button,\s*\n\s*select\s*\{\s*\n\s*font-family: var\(--font-mono\)/);
  });
});
