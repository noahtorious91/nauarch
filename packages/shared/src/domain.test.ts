import { describe, expect, it } from 'vitest';
import {
  AgentSchema,
  CronExprSchema,
  ScheduleSpecSchema,
  SpawnDraftSchema,
  ToolsMapSchema,
} from './domain.js';
import {
  AGENT_STATUS_KEYS,
  GEM_SHAPES,
  LIVERY_RECESS,
  MEMORY_TYPES,
  MEMORY_TYPE_KEYS,
  PROFILE_PRESETS,
  PROFILE_KEYS,
  PROVIDERS,
  PROVIDER_LIVERIES,
  SCAFFOLD_CHASSIS,
  SCAFFOLD_KEYS,
  STATUS_COLORS,
  TOOL_KEYS,
  modelsFor,
} from './catalogs.js';

describe('ScheduleSpecSchema', () => {
  it('accepts interval specs', () => {
    expect(
      ScheduleSpecSchema.parse({ mode: 'interval', every: 15, unit: 'minutes' }),
    ).toEqual({ mode: 'interval', every: 15, unit: 'minutes' });
  });

  it('accepts 5-field cron specs and rejects malformed ones', () => {
    expect(ScheduleSpecSchema.parse({ mode: 'cron', expr: '0 9 * * *' }).mode).toBe('cron');
    expect(() => ScheduleSpecSchema.parse({ mode: 'cron', expr: '0 9 * *' })).toThrow();
    expect(() => ScheduleSpecSchema.parse({ mode: 'interval', every: 0, unit: 'minutes' })).toThrow();
  });

  it('validates cron field count only via CronExprSchema shape', () => {
    expect(CronExprSchema.parse(' */15 * * * * ')).toBe('*/15 * * * *');
  });
});

describe('SpawnDraftSchema defaults', () => {
  it('matches the prototype defaultDraft (sandbox deviation documented in spec)', () => {
    const d = SpawnDraftSchema.parse({});
    expect(d).toMatchObject({
      name: '',
      profile: 'coding',
      trigger: 'ondemand',
      task: '',
      count: 1,
      region: 'us-east-1',
      provider: 'anthropic',
      model: 'claude-sonnet-4.6',
      scaffold: 'claude-code',
      sandbox: 'local-shell',
      memorySource: 'fresh',
      schedule: { mode: 'interval', every: 15, unit: 'minutes' },
      temperature: 0.5,
      memoryType: 'stateless',
    });
    expect(d.claudeMd).toBe(PROFILE_PRESETS.coding.claudeMd);
    expect(d.tools).toEqual({ bash: true, file_edit: true, code_search: true, git: true, python: true });
  });

  it('accepts clone memory sources and rejects unknown ones', () => {
    expect(SpawnDraftSchema.parse({ memorySource: 'clone:AGT-1042' }).memorySource).toBe(
      'clone:AGT-1042',
    );
    expect(() => SpawnDraftSchema.parse({ memorySource: 'clone:bogus' })).toThrow();
  });
});

describe('catalogs integrity', () => {
  it('profile presets only reference known tool keys', () => {
    for (const profile of PROFILE_KEYS) {
      for (const tool of PROFILE_PRESETS[profile].tools) {
        expect(TOOL_KEYS).toContain(tool);
      }
    }
  });

  it('every provider has at least one model and a color', () => {
    for (const p of PROVIDERS) {
      expect(p.models.length).toBeGreaterThan(0);
      expect(p.color).toMatch(/^#[0-9a-f]{6}$/);
      expect(modelsFor(p.key)).toEqual(p.models);
    }
  });

  it('tools map rejects unknown keys', () => {
    expect(() => ToolsMapSchema.parse({ warp_drive: true })).toThrow();
  });
});

describe('AgentSchema', () => {
  it('parses a fully-populated agent', () => {
    const now = new Date().toISOString();
    const agent = {
      id: 'AGT-1042',
      name: 'code-reviewer-01',
      profile: 'coding',
      provider: 'anthropic',
      model: 'claude-sonnet-4.6',
      region: 'us-east-1',
      status: 'idle',
      harness: { scaffold: 'claude-code', sandbox: 'local-shell' },
      trigger: 'ondemand',
      schedule: null,
      task: null,
      progress: 0,
      elapsedSec: 0,
      nextRunSec: null,
      idleForSec: 120,
      error: null,
      claudeMd: PROFILE_PRESETS.coding.claudeMd,
      tools: { bash: true },
      temperature: 0.3,
      memoryType: 'vector',
      memory: { content: '', version: 0, sizeKb: 0, updatedAt: now },
      metrics: { tasksDone: 0, errRatePct: 0, tokensK: 0, latencyMs: 0, cpuPct: 0, uptimeHours: 0 },
      createdAt: now,
      updatedAt: now,
    };
    expect(AgentSchema.parse(agent)).toEqual(agent);
  });

  it('bounds temperature to 0–1 and rejects unknown substrates', () => {
    const now = new Date().toISOString();
    const base = {
      id: 'AGT-1042',
      name: 'a',
      profile: 'coding',
      provider: 'anthropic',
      model: 'claude-sonnet-4.6',
      region: 'us-east-1',
      status: 'idle',
      harness: { scaffold: 'claude-code', sandbox: 'local-shell' },
      trigger: 'ondemand',
      schedule: null,
      task: null,
      progress: 0,
      elapsedSec: 0,
      nextRunSec: null,
      idleForSec: null,
      error: null,
      claudeMd: '',
      tools: {},
      temperature: 0.5,
      memoryType: 'stateless',
      memory: { content: '', version: 0, sizeKb: 0, updatedAt: now },
      metrics: { tasksDone: 0, errRatePct: 0, tokensK: 0, latencyMs: 0, cpuPct: 0, uptimeHours: 0 },
      createdAt: now,
      updatedAt: now,
    };
    expect(AgentSchema.parse({ ...base, temperature: 0 }).temperature).toBe(0);
    expect(AgentSchema.parse({ ...base, temperature: 1 }).temperature).toBe(1);
    expect(() => AgentSchema.parse({ ...base, temperature: 1.4 })).toThrow();
    expect(() => AgentSchema.parse({ ...base, temperature: -0.1 })).toThrow();
    expect(() => AgentSchema.parse({ ...base, memoryType: 'psychic' })).toThrow();
  });
});

describe('memory substrates', () => {
  it('every key has a catalog entry with a unique code and a known gem shape', () => {
    const codes = new Set<string>();
    for (const key of MEMORY_TYPE_KEYS) {
      const info = MEMORY_TYPES[key];
      expect(info.key).toBe(key);
      expect(info.code).toMatch(/^M-\d{2}$/);
      expect(GEM_SHAPES).toContain(info.gemShape);
      expect(info.gemColor).toMatch(/^#[0-9a-f]{6}$/);
      expect(info.description.length).toBeGreaterThan(0);
      codes.add(info.code);
    }
    expect(codes.size).toBe(MEMORY_TYPE_KEYS.length);
  });
});

describe('sprite catalogs', () => {
  it('every provider has a livery whose hull matches its display color', () => {
    const abbrs = new Set<string>();
    for (const p of PROVIDERS) {
      const l = PROVIDER_LIVERIES[p.key];
      expect(l.key).toBe(p.key);
      // One identity per provider: card dot and sprite hull are the same hue.
      expect(l.palette.H).toBe(p.color);
      expect(l.palette.V).toBe(LIVERY_RECESS);
      expect(l.palette.E).toBe(l.palette.L);
      expect(l.abbr).toMatch(/^[A-Z]{3}$/);
      abbrs.add(l.abbr);
    }
    expect(abbrs.size).toBe(PROVIDERS.length);
  });

  it('every scaffold has a chassis with a unique code', () => {
    const codes = new Set<string>();
    for (const key of SCAFFOLD_KEYS) {
      const c = SCAFFOLD_CHASSIS[key];
      expect(c.key).toBe(key);
      expect(c.code).toMatch(/^H-\d{2}$/);
      expect(c.chassis.length).toBeGreaterThan(0);
      codes.add(c.code);
    }
    expect(codes.size).toBe(SCAFFOLD_KEYS.length);
    // assistants-api deliberately shares SCOUT until a fourth chassis is
    // drawn (specs/03-unit-identity.md §4).
    expect(SCAFFOLD_CHASSIS['assistants-api'].spriteId).toBe(
      SCAFFOLD_CHASSIS['cursor-agent'].spriteId,
    );
  });
});

describe('status colors', () => {
  it('covers every status and never uses the amber accent', () => {
    for (const status of AGENT_STATUS_KEYS) {
      expect(STATUS_COLORS[status]).toMatch(/^#[0-9a-f]{6}$/);
      // Amber means "selected" / "primary action" — a status painted amber
      // would read as selected (specs/02-design-system.md §3).
      expect(STATUS_COLORS[status]).not.toBe('#f5b301');
    }
    expect(new Set(Object.values(STATUS_COLORS)).size).toBe(AGENT_STATUS_KEYS.length);
  });
});
