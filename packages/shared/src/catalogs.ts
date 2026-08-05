// Catalog data derived verbatim from prototype/extracted/app.dc.js
// (providerCatalog, providerColorMap, scaffoldCatalog, sandboxCatalog,
// toolCatalog, profileTools, claudeTemplate). See specs/01-domain-model.md.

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

export const PROVIDERS: readonly ProviderInfo[] = [
  {
    key: 'anthropic',
    label: 'Anthropic',
    color: '#d97757',
    models: ['claude-opus-4.6', 'claude-sonnet-4.6', 'claude-haiku-4.6'],
  },
  { key: 'openai', label: 'OpenAI', color: '#74aa9c', models: ['gpt-5.1', 'gpt-5.1-mini', 'gpt-4.1'] },
  { key: 'google', label: 'Google', color: '#8ab4f8', models: ['gemini-2.5-pro', 'gemini-2.5-flash'] },
  {
    key: 'openrouter',
    label: 'OpenRouter',
    color: '#b08cf0',
    models: ['openrouter/auto', 'llama-3.3-70b', 'deepseek-v3'],
  },
  { key: 'minimax', label: 'MiniMax', color: '#e6b53d', models: ['minimax-m2', 'minimax-text-01'] },
  {
    key: 'selfhosted',
    label: 'Self-hosted',
    color: '#9aa0a8',
    models: ['llama-3.1-70b · vLLM', 'mistral-large · vLLM', 'qwen2.5-72b · Ollama'],
  },
];

export function modelsFor(key: ProviderKey): readonly string[] {
  return PROVIDERS.find((p) => p.key === key)?.models ?? [];
}

/** Only these providers can actually execute runs in v1. */
export const EXECUTABLE_PROVIDERS: readonly ProviderKey[] = ['anthropic'];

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

export const STATUS_COLORS: Record<AgentStatusKey, string> = {
  active: '#4cd07d',
  scheduled: '#58b6e6',
  idle: '#707782',
  unhealthy: '#f25a4e',
  paused: '#e6b53d',
};
