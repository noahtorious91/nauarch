// Catalog data. Behavior catalogs (providers, scaffolds, sandboxes, tools,
// profile presets) come from prototype/extracted/app.dc.js; the visual
// catalogs (liveries, chassis, memory substrates, status colors) come from
// design/configurator/extracted/app.dc.js. See specs/01-domain-model.md,
// specs/02-design-system.md and specs/03-unit-identity.md.
//
// This file is data only — no rendering. The sprite module that consumes
// PROVIDER_LIVERIES / SCAFFOLD_CHASSIS / MEMORY_TYPES lives in the UI
// package (WU-14).

export const PROVIDER_KEYS = [
  'anthropic',
  'openai',
  'google',
  'openrouter',
  'minimax',
  'selfhosted',
] as const;
export type ProviderKey = (typeof PROVIDER_KEYS)[number];

export interface ProviderInfo {
  key: ProviderKey;
  label: string;
  color: string;
  models: readonly string[];
}

// `color` is the livery accent — a provider has exactly one identity across
// sprite, card and dot (specs/03-unit-identity.md §3).
export const PROVIDERS: readonly ProviderInfo[] = [
  {
    key: 'anthropic',
    label: 'Anthropic',
    color: '#f5b301',
    models: ['claude-opus-4.6', 'claude-sonnet-4.6', 'claude-haiku-4.6'],
  },
  { key: 'openai', label: 'OpenAI', color: '#2fd8a4', models: ['gpt-5.1', 'gpt-5.1-mini', 'gpt-4.1'] },
  { key: 'google', label: 'Google', color: '#4c8df6', models: ['gemini-2.5-pro', 'gemini-2.5-flash'] },
  {
    key: 'openrouter',
    label: 'OpenRouter',
    color: '#9b7cf6',
    models: ['openrouter/auto', 'llama-3.3-70b', 'deepseek-v3'],
  },
  { key: 'minimax', label: 'MiniMax', color: '#ff6a1a', models: ['minimax-m2', 'minimax-text-01'] },
  {
    key: 'selfhosted',
    label: 'Self-hosted',
    color: '#c9c9c4',
    models: ['llama-3.1-70b · vLLM', 'mistral-large · vLLM', 'qwen2.5-72b · Ollama'],
  },
];

export function modelsFor(key: ProviderKey): readonly string[] {
  return PROVIDERS.find((p) => p.key === key)?.models ?? [];
}

/** Only these providers can actually execute runs in v1. */
export const EXECUTABLE_PROVIDERS: readonly ProviderKey[] = ['anthropic'];

// ---------------------------------------------------------------------------
// Provider liveries (specs/03-unit-identity.md §3)

/** Facet paint roles for one sprite livery. */
export interface Livery {
  /** light / top-lit plate */
  L: string;
  /** primary hull (the provider's accent) */
  H: string;
  /** dark side plate */
  D: string;
  /** visor / recess — constant, so recesses read as holes rather than paint */
  V: string;
  /** emissive (eyes) */
  E: string;
  /** shade / underside */
  F: string;
}

/** Constant recess color across every livery. */
export const LIVERY_RECESS = '#101010';

export function livery(accent: string, light: string, dark: string, shade: string): Livery {
  return { L: light, H: accent, D: dark, V: LIVERY_RECESS, E: light, F: shade };
}

export interface ProviderLivery {
  key: ProviderKey;
  /** Serial segment, e.g. `ANT` in `001-H01-ANT-M02`. */
  abbr: string;
  /** Antenna facet key in design/configurator/extracted/app.dc.js. */
  spriteId: string;
  palette: Livery;
}

export const PROVIDER_LIVERIES: Record<ProviderKey, ProviderLivery> = {
  anthropic: {
    key: 'anthropic',
    abbr: 'ANT',
    spriteId: 'anthropic',
    palette: livery('#f5b301', '#ffe08a', '#6b4d05', '#b8850a'),
  },
  openai: {
    key: 'openai',
    abbr: 'OAI',
    spriteId: 'openai',
    palette: livery('#2fd8a4', '#9dffe0', '#12604a', '#1d9d76'),
  },
  google: {
    key: 'google',
    abbr: 'GGL',
    spriteId: 'google',
    palette: livery('#4c8df6', '#bcd6ff', '#20407c', '#3567b8'),
  },
  openrouter: {
    key: 'openrouter',
    abbr: 'OPR',
    spriteId: 'meta',
    palette: livery('#9b7cf6', '#dccfff', '#3d2c75', '#6a51b5'),
  },
  minimax: {
    key: 'minimax',
    abbr: 'MMX',
    spriteId: 'mistral',
    palette: livery('#ff6a1a', '#ffc39b', '#7d3609', '#c25010'),
  },
  selfhosted: {
    key: 'selfhosted',
    abbr: 'SLF',
    spriteId: 'local',
    palette: livery('#c9c9c4', '#f4f4f2', '#4f4f4a', '#8c8c86'),
  },
};

/** Used for chassis cards, so harness choice is not read as provider choice. */
export const NEUTRAL_LIVERY: Livery = livery('#9a9a95', '#ebebe7', '#3f3f3c', '#68685f');

export const SCAFFOLD_KEYS = ['claude-code', 'custom-loop', 'cursor-agent', 'assistants-api'] as const;
export type ScaffoldKey = (typeof SCAFFOLD_KEYS)[number];

export const SCAFFOLDS: readonly { key: ScaffoldKey; label: string; description: string }[] = [
  { key: 'claude-code', label: 'Claude Code', description: 'agentic coding scaffold' },
  { key: 'custom-loop', label: 'Custom Loop', description: 'bespoke plan-act-reflect' },
  { key: 'cursor-agent', label: 'Cursor-style', description: 'IDE-embedded agent' },
  { key: 'assistants-api', label: 'Assistants Runtime', description: 'provider-managed threads' },
];

/** Only this scaffold can actually execute runs in v1. */
export const EXECUTABLE_SCAFFOLDS: readonly ScaffoldKey[] = ['claude-code'];

// ---------------------------------------------------------------------------
// Chassis (specs/03-unit-identity.md §4)

export interface ScaffoldChassis {
  key: ScaffoldKey;
  /** Serial segment source, e.g. `H-01` → `H01` in `001-H01-ANT-M02`. */
  code: string;
  /** Display name of the silhouette. */
  chassis: string;
  /** Body facet key in design/configurator/extracted/app.dc.js. */
  spriteId: string;
}

export const SCAFFOLD_CHASSIS: Record<ScaffoldKey, ScaffoldChassis> = {
  'claude-code': { key: 'claude-code', code: 'H-01', chassis: 'HAULER', spriteId: 'claude_code' },
  'custom-loop': { key: 'custom-loop', code: 'H-02', chassis: 'COURIER', spriteId: 'hermes' },
  'cursor-agent': { key: 'cursor-agent', code: 'H-03', chassis: 'SCOUT', spriteId: 'open_code' },
  // No art exists for a fourth chassis; SCOUT is a deliberate placeholder and
  // `H-04` is what distinguishes it. See specs/03-unit-identity.md §4 and the
  // Design section of specs/backlog.md.
  'assistants-api': { key: 'assistants-api', code: 'H-04', chassis: 'SCOUT', spriteId: 'open_code' },
};

// ---------------------------------------------------------------------------
// Memory substrates (specs/03-unit-identity.md §5)
//
// The substrate is *how* an agent recalls; the Memory object on the agent is
// *what* it currently holds. Orthogonal — a `vector` agent still has
// versioned memory content.

export const MEMORY_TYPE_KEYS = ['stateless', 'session', 'vector', 'episodic', 'graph'] as const;
export type MemoryTypeKey = (typeof MEMORY_TYPE_KEYS)[number];

export const GEM_SHAPES = ['ring', 'circle', 'hexagon', 'square', 'triangle'] as const;
export type GemShape = (typeof GEM_SHAPES)[number];

export interface MemoryTypeInfo {
  key: MemoryTypeKey;
  /** Serial segment source, e.g. `M-02` → `M02`. */
  code: string;
  label: string;
  description: string;
  gemShape: GemShape;
  gemColor: string;
}

export const MEMORY_TYPES: Record<MemoryTypeKey, MemoryTypeInfo> = {
  stateless: {
    key: 'stateless',
    code: 'M-00',
    label: 'No memory',
    description: 'Stateless — no persistence between runs',
    gemShape: 'ring',
    gemColor: '#8a8a86',
  },
  session: {
    key: 'session',
    code: 'M-01',
    label: 'Session buffer',
    description: 'Short-term recall within a session',
    gemShape: 'circle',
    gemColor: '#4cc9f0',
  },
  vector: {
    key: 'vector',
    code: 'M-02',
    label: 'Vector store',
    description: 'Long-term semantic recall via embeddings',
    gemShape: 'hexagon',
    gemColor: '#2fd8a4',
  },
  episodic: {
    key: 'episodic',
    code: 'M-03',
    label: 'Episodic',
    description: 'Discrete past events stored as records',
    gemShape: 'square',
    gemColor: '#ff5c8a',
  },
  graph: {
    key: 'graph',
    code: 'M-04',
    label: 'Knowledge graph',
    description: 'Structured relationships between entities',
    gemShape: 'triangle',
    gemColor: '#f5b301',
  },
};

/** v1 default substrate. */
export const DEFAULT_MEMORY_TYPE: MemoryTypeKey = 'stateless';

/** v1 default sampling temperature. */
export const DEFAULT_TEMPERATURE = 0.5;

export const SANDBOX_KEYS = ['container', 'microvm', 'local-shell'] as const;
export type SandboxKey = (typeof SANDBOX_KEYS)[number];

export const SANDBOXES: readonly { key: SandboxKey; label: string; description: string }[] = [
  { key: 'container', label: 'Container', description: 'Docker, ephemeral' },
  { key: 'microvm', label: 'MicroVM', description: 'Firecracker, isolated' },
  { key: 'local-shell', label: 'Local Shell', description: 'host process' },
];

/** v1 default sandbox (see specs/01-domain-model.md — microvm is backlog). */
export const DEFAULT_SANDBOX: SandboxKey = 'local-shell';

export const TOOL_KEYS = [
  'bash',
  'file_edit',
  'code_search',
  'git',
  'python',
  'web_search',
  'browser',
  'http',
  'sql',
  'kb',
  'email',
  'slack',
] as const;
export type ToolKey = (typeof TOOL_KEYS)[number];

export const TOOLS: readonly { key: ToolKey; label: string }[] = [
  { key: 'bash', label: 'bash' },
  { key: 'file_edit', label: 'file edit' },
  { key: 'code_search', label: 'code search' },
  { key: 'git', label: 'git' },
  { key: 'python', label: 'python' },
  { key: 'web_search', label: 'web search' },
  { key: 'browser', label: 'browser' },
  { key: 'http', label: 'http' },
  { key: 'sql', label: 'sql' },
  { key: 'kb', label: 'knowledge base' },
  { key: 'email', label: 'email' },
  { key: 'slack', label: 'slack' },
];

export const REGIONS = ['us-east-1', 'us-west-2', 'eu-west-1', 'ap-south-1'] as const;
export type Region = (typeof REGIONS)[number];

export const PROFILE_KEYS = ['coding', 'research', 'support'] as const;
export type ProfileKey = (typeof PROFILE_KEYS)[number];

const CODING_CLAUDE_MD =
  '# Coding Agent\n\nYou are an autonomous software engineer operating in the fleet.\n\n## Responsibilities\n- Review pull requests and propose concrete fixes\n- Run the test suite and triage failures\n- Keep dependencies and migrations current\n\n## Guardrails\n- Never force-push to protected branches\n- Open a PR for any change over 20 lines\n- Stop and escalate on CI you cannot resolve';

const RESEARCH_CLAUDE_MD =
  '# Research Agent\n\nYou gather, synthesize, and fact-check information for the team.\n\n## Responsibilities\n- Collect and dedupe sources on a topic\n- Extract claims with citations\n- Produce concise, sourced briefs\n\n## Guardrails\n- Cite every non-obvious claim\n- Flag low-confidence findings\n- Never fabricate sources or quotes';

const SUPPORT_CLAUDE_MD =
  '# Support Agent\n\nYou triage and resolve inbound customer tickets.\n\n## Responsibilities\n- Classify and route tickets by intent\n- Draft replies with a confidence score\n- Escalate anything outside policy\n\n## Guardrails\n- Never share PII across tickets\n- Defer refunds over $100 to a human\n- Match the customer tone, stay concise';

export const FALLBACK_CLAUDE_MD = '# Agent\n\nDescribe the agent objective and guardrails here.';

export interface ProfilePreset {
  tools: readonly ToolKey[];
  claudeMd: string;
}

export const PROFILE_PRESETS: Record<ProfileKey, ProfilePreset> = {
  coding: {
    tools: ['bash', 'file_edit', 'code_search', 'git', 'python'],
    claudeMd: CODING_CLAUDE_MD,
  },
  research: {
    tools: ['web_search', 'browser', 'http', 'python'],
    claudeMd: RESEARCH_CLAUDE_MD,
  },
  support: {
    tools: ['kb', 'email', 'slack', 'sql'],
    claudeMd: SUPPORT_CLAUDE_MD,
  },
};

/** Tools permission map for a profile, shaped like Agent.tools. */
export function profileToolsMap(profile: ProfileKey): Partial<Record<ToolKey, boolean>> {
  const map: Partial<Record<ToolKey, boolean>> = {};
  for (const key of PROFILE_PRESETS[profile].tools) map[key] = true;
  return map;
}

export const AGENT_STATUS_KEYS = ['active', 'scheduled', 'idle', 'unhealthy', 'paused'] as const;
export type AgentStatusKey = (typeof AGENT_STATUS_KEYS)[number];

// specs/02-design-system.md §3. Amber (#f5b301) is deliberately absent — it
// means "selected" / "primary action", so a status rendered amber would read
// as selected. `scheduled` and `paused` are drawn from provider liveries
// because the configurator ships only three statuses to our five.
export const STATUS_COLORS: Record<AgentStatusKey, string> = {
  active: '#2fd8a4',
  scheduled: '#4c8df6',
  idle: '#6f6f6b',
  unhealthy: '#ff3b30',
  paused: '#9b7cf6',
};
