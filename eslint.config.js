import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

// specs/02-design-system.md §7: colors live in exactly one place. A hex
// literal anywhere else in the UI is drift, and drift should fail CI rather
// than accumulate. Domain palettes (status colors, provider liveries, memory
// gems) are catalog data in @nauarch/shared; everything else is a token.
const NO_RAW_HEX = {
  files: ['apps/web/src/**/*.{ts,tsx}', 'packages/ui/src/**/*.{ts,tsx}'],
  ignores: [
    'packages/ui/src/tokens.ts',
    // Tests legitimately pin literal values — asserting that the accent is
    // exactly #f5b301 is how an accidental token change gets caught.
    '**/*.test.ts',
    '**/*.test.tsx',
  ],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector: 'Literal[value=/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
        message:
          'Raw hex color. Import a token from @nauarch/ui (tokens/STATUS_COLORS/PROVIDER_LIVERIES/MEMORY_TYPES) — see specs/02-design-system.md §7. If it is genuinely a new system color, add it to packages/ui/src/tokens.ts.',
      },
      {
        selector: 'TemplateElement[value.raw=/#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b/]',
        message:
          'Raw hex color in a template literal. Interpolate a token from @nauarch/ui instead — see specs/02-design-system.md §7.',
      },
    ],
  },
};

export default tseslint.config(
  // prototype/ and design/ hold vendored dc-runtime bundles and their
  // extracted sources — design references, not our code.
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'prototype/**',
      'design/**',
      // Generated from the design source by tools/port_sprite_data.mjs.
      'packages/ui/src/sprite/facets.generated.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  // tools/ are node scripts run by hand, not bundled app code.
  {
    files: ['tools/**/*.mjs'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly' } },
  },
  NO_RAW_HEX,
);
