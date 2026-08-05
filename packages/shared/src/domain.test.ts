import { describe, expect, it } from 'vitest';
import {
  AgentSchema,
  CronExprSchema,
  ScheduleSpecSchema,
  SpawnDraftSchema,
  ToolsMapSchema,
} from './domain.js';
import { PROFILE_PRESETS, PROFILE_KEYS, TOOL_KEYS, PROVIDERS, modelsFor } from './catalogs.js';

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
      memory: { content: '', version: 0, sizeKb: 0, updatedAt: now },
      metrics: { tasksDone: 0, errRatePct: 0, tokensK: 0, latencyMs: 0, cpuPct: 0, uptimeHours: 0 },
      createdAt: now,
      updatedAt: now,
    };
    expect(AgentSchema.parse(agent)).toEqual(agent);
  });
});
