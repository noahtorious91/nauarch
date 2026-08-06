import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  // prototype/ and design/ hold vendored dc-runtime bundles and their
  // extracted sources — design references, not our code.
  { ignores: ['**/dist/**', '**/node_modules/**', 'prototype/**', 'design/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
);
