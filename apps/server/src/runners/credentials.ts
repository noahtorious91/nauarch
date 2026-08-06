// v1 credential backing: environment variables. Drivers receive this through
// RunContext and never read process.env themselves, so WU-11 can substitute a
// macOS Keychain store by swapping the implementation here.

import type { ProviderKey } from '@nauarch/shared';
import type { CredentialsResolver } from './types.js';

/** Env var consulted per provider, in order. */
export const CREDENTIAL_ENV_VARS: Record<ProviderKey, readonly string[]> = {
  anthropic: ['ANTHROPIC_API_KEY'],
  openai: ['OPENAI_API_KEY'],
  google: ['GOOGLE_API_KEY', 'GEMINI_API_KEY'],
  openrouter: ['OPENROUTER_API_KEY'],
  minimax: ['MINIMAX_API_KEY'],
  selfhosted: ['NAUARCH_SELFHOSTED_API_KEY'],
};

export function createEnvCredentials(
  env: NodeJS.ProcessEnv = process.env,
): CredentialsResolver {
  return {
    async resolve(provider) {
      for (const name of CREDENTIAL_ENV_VARS[provider] ?? []) {
        const value = env[name];
        if (value && value.length > 0) return value;
      }
      return undefined;
    },
  };
}
