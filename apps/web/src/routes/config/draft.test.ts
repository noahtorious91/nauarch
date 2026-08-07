import { beforeEach, describe, expect, it } from 'vitest';
import {
  PROFILE_PRESETS,
  SpawnDraftSchema,
  type Agent,
  type ToolsMap,
} from '@nauarch/shared';
import {
  BLANK_DRAFT,
  configPatchOf,
  draftFromAgent,
  draftReducer,
  draftStash,
  isDirtyDraft,
  isEmptyPatch,
  normalizeTools,
  spawnDraftOf,
  type ConfigDraft,
} from './draft.js';

const now = new Date().toISOString();

function makeAgent(over: Partial<Agent> = {}): Agent {
  return {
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
    task: 'Reviewing PR #4821',
    progress: 0,
    elapsedSec: 0,
    nextRunSec: null,
    idleForSec: 12,
    error: null,
    claudeMd: '# Reviewer',
    tools: { bash: true, git: true },
    temperature: 0.2,
    memoryType: 'vector',
    memory: { content: '', version: 1, sizeKb: 0, updatedAt: now },
    metrics: { tasksDone: 3, errRatePct: 0, tokensK: 1, latencyMs: 90, cpuPct: 4, uptimeHours: 2 },
    createdAt: now,
    updatedAt: now,
    ...over,
  };
}

describe('draft reducer', () => {
  it('sets fields verbatim', () => {
    const next = draftReducer(BLANK_DRAFT, { type: 'set', patch: { task: 'ship it' } });
    expect(next.task).toBe('ship it');
    expect(next).not.toBe(BLANK_DRAFT);
  });

  it('carries a compatible model across a provider change and replaces an incompatible one', () => {
    const openai = draftReducer(BLANK_DRAFT, { type: 'provider', provider: 'openai' });
    expect(openai.provider).toBe('openai');
    expect(openai.model).toBe('gpt-5.1');

    const pinned: ConfigDraft = { ...BLANK_DRAFT, provider: 'openai', model: 'gpt-4.1' };
    expect(draftReducer(pinned, { type: 'provider', provider: 'openai' }).model).toBe('gpt-4.1');
  });

  it('applies a profile preset only while the directive and grants are untouched', () => {
    const research = draftReducer(BLANK_DRAFT, { type: 'profile', profile: 'research' });
    expect(research.claudeMd).toBe(PROFILE_PRESETS.research.claudeMd);
    expect(research.tools).toEqual({ web_search: true, browser: true, http: true, python: true });

    const edited: ConfigDraft = { ...BLANK_DRAFT, claudeMd: '# hand written' };
    const kept = draftReducer(edited, { type: 'profile', profile: 'support' });
    expect(kept.profile).toBe('support');
    expect(kept.claudeMd).toBe('# hand written');
    expect(kept.tools).toEqual(BLANK_DRAFT.tools);
  });

  it('toggles a tool grant on and off', () => {
    const on = draftReducer(BLANK_DRAFT, { type: 'tool', tool: 'slack' });
    expect(on.tools.slack).toBe(true);
    expect(draftReducer(on, { type: 'tool', tool: 'slack' }).tools.slack).toBeUndefined();
  });

  it('resets wholesale', () => {
    const target: ConfigDraft = { ...BLANK_DRAFT, name: 'restored' };
    expect(draftReducer(BLANK_DRAFT, { type: 'reset', draft: target })).toBe(target);
  });
});

describe('spawn draft construction', () => {
  it('produces a schema-valid SpawnDraft from a fully configured draft', () => {
    let draft = BLANK_DRAFT;
    draft = draftReducer(draft, { type: 'set', patch: { name: '  night-shift  ', task: '  triage  ' } });
    draft = draftReducer(draft, { type: 'provider', provider: 'google' });
    draft = draftReducer(draft, { type: 'profile', profile: 'research' });
    draft = draftReducer(draft, { type: 'memoryType', memoryType: 'graph' });
    draft = draftReducer(draft, { type: 'tool', tool: 'slack' });
    draft = draftReducer(draft, {
      type: 'set',
      patch: {
        scaffold: 'cursor-agent',
        sandbox: 'container',
        region: 'eu-west-1',
        temperature: 0.85,
        count: 3,
        trigger: 'scheduled',
        schedule: { mode: 'interval', every: 2, unit: 'hours' },
      },
    });

    const spawn = spawnDraftOf(draft);
    expect(SpawnDraftSchema.safeParse(spawn).success).toBe(true);
    expect(spawn).toMatchObject({
      name: 'night-shift',
      task: 'triage',
      profile: 'research',
      provider: 'google',
      model: 'gemini-2.5-pro',
      scaffold: 'cursor-agent',
      sandbox: 'container',
      region: 'eu-west-1',
      temperature: 0.85,
      memoryType: 'graph',
      count: 3,
      trigger: 'scheduled',
      schedule: { mode: 'interval', every: 2, unit: 'hours' },
    });
    const expectedTools: ToolsMap = { slack: true };
    for (const key of PROFILE_PRESETS.research.tools) expectedTools[key] = true;
    expect(spawn.tools).toEqual(expectedTools);
  });

  it('drops an imported payload the operator is no longer using', () => {
    const draft: ConfigDraft = {
      ...BLANK_DRAFT,
      memorySource: 'fresh',
      importedMemory: 'stale paste',
    };
    expect(spawnDraftOf(draft).importedMemory).toBe('');
  });

  it('rejects a draft the domain would refuse', () => {
    expect(() => spawnDraftOf({ ...BLANK_DRAFT, count: 99 })).toThrow();
  });
});

describe('config patch', () => {
  it('is empty for a draft straight off the agent', () => {
    const agent = makeAgent();
    expect(isEmptyPatch(configPatchOf(draftFromAgent(agent), agent))).toBe(true);
  });

  it('carries only what changed', () => {
    const agent = makeAgent();
    const draft = draftReducer(draftFromAgent(agent), {
      type: 'set',
      patch: { temperature: 0.9, scaffold: 'custom-loop' },
    });
    expect(configPatchOf(draft, agent)).toEqual({
      temperature: 0.9,
      harness: { scaffold: 'custom-loop', sandbox: 'local-shell' },
    });
  });

  it('sends a cleared brief as null, and never sends a blank name', () => {
    const agent = makeAgent();
    const draft = draftReducer(draftFromAgent(agent), {
      type: 'set',
      patch: { task: '   ', name: '   ' },
    });
    expect(configPatchOf(draft, agent)).toEqual({ task: null });
  });

  it('normalizes tool grants so a false-valued map is not a change', () => {
    const agent = makeAgent({ tools: { bash: true, git: true, python: false } });
    expect(isEmptyPatch(configPatchOf(draftFromAgent(agent), agent))).toBe(true);
    expect(normalizeTools(agent.tools)).toEqual({ bash: true, git: true });
  });

  it('never diffs a schedule the trigger has switched off', () => {
    // Otherwise a customized schedule plus `ondemand` would differ forever:
    // the server stores null, the editor keeps its value, and the debounced
    // patch would never settle.
    const agent = makeAgent({ trigger: 'ondemand', schedule: null });
    const draft = draftReducer(draftFromAgent(agent), {
      type: 'set',
      patch: { schedule: { mode: 'cron', expr: '0 9 * * *' } },
    });
    expect(isEmptyPatch(configPatchOf(draft, agent))).toBe(true);

    const scheduled = draftReducer(draft, { type: 'set', patch: { trigger: 'scheduled' } });
    expect(configPatchOf(scheduled, agent)).toEqual({
      trigger: 'scheduled',
      schedule: { mode: 'cron', expr: '0 9 * * *' },
    });
  });

  it('round-trips: applying the patch to the agent empties the diff', () => {
    const agent = makeAgent();
    const draft = draftReducer(draftFromAgent(agent), {
      type: 'set',
      patch: { name: 'renamed', temperature: 0.4 },
    });
    const patched = makeAgent({ ...configPatchOf(draft, agent) });
    expect(isEmptyPatch(configPatchOf(draft, patched))).toBe(true);
  });
});

describe('draft stash', () => {
  beforeEach(() => draftStash.clear());

  it('holds a draft across navigation and is cleared on deploy', () => {
    expect(draftStash.read()).toBeNull();
    const draft: ConfigDraft = { ...BLANK_DRAFT, name: 'in progress' };
    draftStash.write(draft);
    expect(draftStash.read()).toEqual(draft);
    draftStash.clear();
    expect(draftStash.read()).toBeNull();
  });
});

describe('dirty detection', () => {
  it('sees a blank draft as clean and any real edit as dirty', () => {
    expect(isDirtyDraft(BLANK_DRAFT)).toBe(false);
    expect(isDirtyDraft({ ...BLANK_DRAFT, name: 'x' })).toBe(true);
    expect(isDirtyDraft(draftReducer(BLANK_DRAFT, { type: 'tool', tool: 'slack' }))).toBe(true);
    expect(
      isDirtyDraft(draftReducer(BLANK_DRAFT, { type: 'memoryType', memoryType: 'graph' })),
    ).toBe(true);
  });
});
