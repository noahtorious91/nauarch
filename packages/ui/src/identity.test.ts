import { describe, expect, it } from 'vitest';
import { TOOL_KEYS, type Agent } from '@nauarch/shared';
import { checksumOf, serialOf, toolMaskOf, unitOf } from './sprite/identity.js';

type Identity = Pick<Agent, 'id' | 'provider' | 'harness' | 'memoryType' | 'temperature' | 'tools'>;

const agent = (over: Partial<Identity> = {}): Identity => ({
  id: 'AGT-1042',
  provider: 'anthropic',
  harness: { scaffold: 'claude-code', sandbox: 'local-shell' },
  memoryType: 'vector',
  temperature: 0.5,
  tools: {},
  ...over,
});

describe('unitOf', () => {
  it('pads to three digits but never truncates', () => {
    expect(unitOf('AGT-7')).toBe('007');
    expect(unitOf('AGT-42')).toBe('042');
    expect(unitOf('AGT-1042')).toBe('1042');
    // Truncating to keep a fixed width would collide these two, and a serial
    // is an identity string (specs/03-unit-identity.md §6).
    expect(unitOf('AGT-1042')).not.toBe(unitOf('AGT-2042'));
  });
});

describe('serialOf', () => {
  it('encodes unit, chassis, provider and substrate', () => {
    expect(serialOf(agent())).toBe('1042-H01-ANT-M02');
  });

  it('changes when any encoded axis changes', () => {
    const base = serialOf(agent());
    expect(serialOf(agent({ provider: 'openrouter' }))).toBe('1042-H01-OPR-M02');
    expect(serialOf(agent({ memoryType: 'stateless' }))).toBe('1042-H01-ANT-M00');
    expect(
      serialOf(agent({ harness: { scaffold: 'custom-loop', sandbox: 'local-shell' } })),
    ).toBe('1042-H02-ANT-M02');
    // …and not when something it does not encode changes.
    expect(serialOf(agent({ temperature: 0.9 }))).toBe(base);
  });

  it('distinguishes all four scaffolds even though two share a silhouette', () => {
    const codes = (['claude-code', 'custom-loop', 'cursor-agent', 'assistants-api'] as const).map(
      (scaffold) => serialOf(agent({ harness: { scaffold, sandbox: 'local-shell' } })),
    );
    expect(new Set(codes).size).toBe(4);
  });
});

describe('toolMaskOf', () => {
  it('is three hex digits for the 12-tool catalog', () => {
    expect(toolMaskOf({})).toBe('000');
    expect(toolMaskOf({ bash: true })).toBe('001');
    expect(toolMaskOf({ file_edit: true })).toBe('002');
    expect(toolMaskOf({ bash: true, code_search: true })).toBe('005');
    const all = Object.fromEntries(TOOL_KEYS.map((k) => [k, true]));
    expect(toolMaskOf(all)).toBe('FFF');
    expect(toolMaskOf(all)).toHaveLength(3);
  });

  it('ignores explicitly-false grants', () => {
    expect(toolMaskOf({ bash: false, git: true })).toBe(toolMaskOf({ git: true }));
  });
});

describe('checksumOf', () => {
  it('appends temperature and tool grants to the serial', () => {
    expect(checksumOf(agent({ tools: { bash: true, git: true } }))).toBe(
      '1042-H01-ANT-M02.T050.009',
    );
    expect(checksumOf(agent({ temperature: 0 }))).toBe('1042-H01-ANT-M02.T000.000');
    expect(checksumOf(agent({ temperature: 1 }))).toBe('1042-H01-ANT-M02.T100.000');
    expect(checksumOf(agent({ temperature: 0.05 }))).toBe('1042-H01-ANT-M02.T005.000');
  });
});
