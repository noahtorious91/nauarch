// Derived agent identity: serial and checksum (specs/03-unit-identity.md §6).
// Neither is stored — both are pure functions of an agent's configuration, so
// a config change is visible in the identity string.

import {
  MEMORY_TYPES,
  PROVIDER_LIVERIES,
  SCAFFOLD_CHASSIS,
  TOOL_KEYS,
  type Agent,
} from '@nauarch/shared';

/** Numeric part of an `AGT-<n>` id, at least 3 digits. Never truncated. */
export function unitOf(agentId: string): string {
  const digits = /(\d+)$/.exec(agentId)?.[1] ?? '0';
  return digits.padStart(3, '0');
}

type IdentityInput = Pick<
  Agent,
  'id' | 'provider' | 'harness' | 'memoryType' | 'temperature' | 'tools'
>;

/** e.g. `1042-H01-ANT-M02` — unit, chassis, provider, substrate. */
export function serialOf(agent: IdentityInput): string {
  const chassis = SCAFFOLD_CHASSIS[agent.harness.scaffold].code.replace('-', '');
  const provider = PROVIDER_LIVERIES[agent.provider].abbr;
  const memory = MEMORY_TYPES[agent.memoryType].code.replace('-', '');
  return `${unitOf(agent.id)}-${chassis}-${provider}-${memory}`;
}

/**
 * Bitmask over TOOL_KEYS in catalog order, uppercase hex.
 * 12 tools → 3 hex digits (the configurator's 8 tools needed only 2).
 */
export function toolMaskOf(tools: Agent['tools']): string {
  let mask = 0;
  TOOL_KEYS.forEach((key, i) => {
    if (tools[key]) mask |= 1 << i;
  });
  return mask.toString(16).toUpperCase().padStart(3, '0');
}

/** e.g. `1042-H01-ANT-M02.T050.00A` — serial plus temperature and tool grants. */
export function checksumOf(agent: IdentityInput): string {
  const temp = String(Math.round(agent.temperature * 100)).padStart(3, '0');
  return `${serialOf(agent)}.T${temp}.${toolMaskOf(agent.tools)}`;
}
