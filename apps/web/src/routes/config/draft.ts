// The configurator's editing state (spec wu-15).
//
// One shape serves both routes: `/agents/new` holds a draft client-side until
// DEPLOY, `/agents/:id/config` seeds the same shape from a live agent and
// diffs it back as a PATCH. That is why the draft *is* a `SpawnDraft` — the
// creation payload is the editing model, so nothing has to be translated at
// the moment it matters.

import {
  MEMORY_TYPE_KEYS,
  PROFILE_KEYS,
  PROFILE_PRESETS,
  SpawnDraftSchema,
  TOOL_KEYS,
  modelsFor,
  profileToolsMap,
  type Agent,
  type AgentConfigPatch,
  type MemoryTypeKey,
  type Profile,
  type ProviderKey,
  type ScheduleSpec,
  type SpawnDraft,
  type ToolKey,
  type ToolsMap,
} from '@nauarch/shared';

export type ConfigDraft = SpawnDraft;

/** Domain defaults, not a second copy of them (`SpawnDraftSchema` owns these). */
export const BLANK_DRAFT: ConfigDraft = SpawnDraftSchema.parse({});

/** Placeholder id for an undeployed draft: unit `000` reads as "unassigned". */
export const DRAFT_AGENT_ID = 'AGT-0';

// ---------------------------------------------------------------------------
// Conversions

export function draftFromAgent(agent: Agent): ConfigDraft {
  return {
    name: agent.name,
    profile: agent.profile,
    trigger: agent.trigger,
    task: agent.task ?? '',
    // Spawn-only fields have no meaning for an existing agent; they are pinned
    // so they can never enter a diff.
    count: 1,
    memorySource: 'fresh',
    importedMemory: '',
    region: agent.region,
    provider: agent.provider,
    model: agent.model,
    scaffold: agent.harness.scaffold,
    sandbox: agent.harness.sandbox,
    schedule: agent.schedule ?? BLANK_DRAFT.schedule,
    claudeMd: agent.claudeMd,
    tools: normalizeTools(agent.tools),
    temperature: agent.temperature,
    memoryType: agent.memoryType,
  };
}

/** Granted tools only, in catalog order — the canonical form we send and compare. */
export function normalizeTools(tools: ToolsMap): ToolsMap {
  const out: ToolsMap = {};
  for (const key of TOOL_KEYS) if (tools[key]) out[key] = true;
  return out;
}

export function toolsEqual(a: ToolsMap, b: ToolsMap): boolean {
  return TOOL_KEYS.every((k) => !!a[k] === !!b[k]);
}

export function grantedTools(tools: ToolsMap): readonly ToolKey[] {
  return TOOL_KEYS.filter((k) => !!tools[k]);
}

function schedulesEqual(a: ScheduleSpec | null, b: ScheduleSpec | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.mode !== b.mode) return false;
  return a.mode === 'cron'
    ? a.expr === (b as Extract<ScheduleSpec, { mode: 'cron' }>).expr
    : a.every === (b as Extract<ScheduleSpec, { mode: 'interval' }>).every &&
        a.unit === (b as Extract<ScheduleSpec, { mode: 'interval' }>).unit;
}

/** Validated creation payload. Throws if the draft is not deployable. */
export function spawnDraftOf(draft: ConfigDraft): SpawnDraft {
  return SpawnDraftSchema.parse({
    ...draft,
    name: draft.name.trim(),
    task: draft.task.trim(),
    tools: normalizeTools(draft.tools),
    // A schedule only exists for a scheduled trigger; the editor keeps its
    // value either way so toggling the trigger back does not lose it.
    schedule: draft.trigger === 'scheduled' ? draft.schedule : BLANK_DRAFT.schedule,
    importedMemory: draft.memorySource === 'import' ? draft.importedMemory : '',
  });
}

/**
 * Only what actually differs from the stored agent. Fields that exist purely
 * for spawning (`count`, `memorySource`, `importedMemory`) never appear, and
 * `schedule` only appears while the trigger is `scheduled` — otherwise the
 * server's "no schedule unless scheduled" rule and a customized editor value
 * would disagree forever and the debounced patch would never settle.
 */
export function configPatchOf(draft: ConfigDraft, agent: Agent): AgentConfigPatch {
  const patch: AgentConfigPatch = {};
  const name = draft.name.trim();
  if (name.length > 0 && name !== agent.name) patch.name = name;

  const task = draft.task.trim() || null;
  if (task !== agent.task) patch.task = task;

  if (draft.profile !== agent.profile) patch.profile = draft.profile;
  if (draft.provider !== agent.provider) patch.provider = draft.provider;
  if (draft.model !== agent.model) patch.model = draft.model;
  if (draft.region !== agent.region) patch.region = draft.region;
  if (draft.scaffold !== agent.harness.scaffold || draft.sandbox !== agent.harness.sandbox) {
    patch.harness = { scaffold: draft.scaffold, sandbox: draft.sandbox };
  }
  if (draft.trigger !== agent.trigger) patch.trigger = draft.trigger;
  if (draft.trigger === 'scheduled' && !schedulesEqual(draft.schedule, agent.schedule)) {
    patch.schedule = draft.schedule;
  }
  if (draft.claudeMd !== agent.claudeMd) patch.claudeMd = draft.claudeMd;
  if (!toolsEqual(draft.tools, agent.tools)) patch.tools = normalizeTools(draft.tools);
  if (draft.temperature !== agent.temperature) patch.temperature = draft.temperature;
  if (draft.memoryType !== agent.memoryType) patch.memoryType = draft.memoryType;
  return patch;
}

export const isEmptyPatch = (patch: AgentConfigPatch): boolean =>
  Object.keys(patch).length === 0;

/** Has the operator put anything into a blank draft worth warning about? */
export function isDirtyDraft(draft: ConfigDraft): boolean {
  return (
    draft.name.trim() !== BLANK_DRAFT.name ||
    draft.task.trim() !== BLANK_DRAFT.task ||
    draft.profile !== BLANK_DRAFT.profile ||
    draft.provider !== BLANK_DRAFT.provider ||
    draft.model !== BLANK_DRAFT.model ||
    draft.region !== BLANK_DRAFT.region ||
    draft.scaffold !== BLANK_DRAFT.scaffold ||
    draft.sandbox !== BLANK_DRAFT.sandbox ||
    draft.trigger !== BLANK_DRAFT.trigger ||
    draft.count !== BLANK_DRAFT.count ||
    draft.memorySource !== BLANK_DRAFT.memorySource ||
    draft.temperature !== BLANK_DRAFT.temperature ||
    draft.memoryType !== BLANK_DRAFT.memoryType ||
    draft.claudeMd !== BLANK_DRAFT.claudeMd ||
    !toolsEqual(draft.tools, BLANK_DRAFT.tools) ||
    !schedulesEqual(draft.schedule, BLANK_DRAFT.schedule)
  );
}

// ---------------------------------------------------------------------------
// Reducer

export type DraftAction =
  | { type: 'set'; patch: Partial<ConfigDraft> }
  | { type: 'provider'; provider: ProviderKey }
  | { type: 'profile'; profile: Profile }
  | { type: 'memoryType'; memoryType: MemoryTypeKey }
  | { type: 'tool'; tool: ToolKey }
  | { type: 'reset'; draft: ConfigDraft };

/** True while the directive and grants are still exactly some profile's preset. */
function isUntouchedPreset(draft: ConfigDraft): boolean {
  return PROFILE_KEYS.some(
    (key) =>
      PROFILE_PRESETS[key].claudeMd === draft.claudeMd &&
      toolsEqual(profileToolsMap(key), draft.tools),
  );
}

export function draftReducer(state: ConfigDraft, action: DraftAction): ConfigDraft {
  switch (action.type) {
    case 'set':
      return { ...state, ...action.patch };

    case 'provider': {
      // A model belongs to a provider; carrying `gpt-5.1` into Anthropic would
      // produce an agent that cannot run.
      const models = modelsFor(action.provider);
      const model = models.includes(state.model) ? state.model : (models[0] ?? state.model);
      return { ...state, provider: action.provider, model };
    }

    case 'profile': {
      // The preset is a starting point, not a policy: it is applied only while
      // the directive and grants are still untouched, so switching profile
      // never silently discards hand-written instructions.
      if (state.profile === action.profile) return state;
      const next = { ...state, profile: action.profile };
      if (!isUntouchedPreset(state)) return next;
      return {
        ...next,
        claudeMd: PROFILE_PRESETS[action.profile].claudeMd,
        tools: profileToolsMap(action.profile),
      };
    }

    case 'memoryType':
      return MEMORY_TYPE_KEYS.includes(action.memoryType)
        ? { ...state, memoryType: action.memoryType }
        : state;

    case 'tool': {
      const tools = { ...state.tools };
      if (tools[action.tool]) delete tools[action.tool];
      else tools[action.tool] = true;
      return { ...state, tools };
    }

    case 'reset':
      return action.draft;
  }
}

// ---------------------------------------------------------------------------
// In-session stash
//
// The draft is client-side, so navigating to another surface and back must not
// lose it (spec wu-15). A module-level slot is enough: it lives exactly as long
// as the tab, which is exactly as long as the draft is meaningful.

let stashed: ConfigDraft | null = null;

export const draftStash = {
  read: (): ConfigDraft | null => stashed,
  write: (draft: ConfigDraft | null): void => {
    stashed = draft;
  },
  clear: (): void => {
    stashed = null;
  },
};
