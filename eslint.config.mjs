import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import sonarjs from 'eslint-plugin-sonarjs';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'worker.js']),
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      // jsx-a11y is already registered by eslint-config-next — just add rules below
      sonarjs,
    },
    rules: {
      // Unused vars: allow underscore-prefixed intentionally unused params
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // No explicit any — force proper typing
      '@typescript-eslint/no-explicit-any': 'warn',
      // Enforce const over let when no reassignment
      'prefer-const': 'error',
      // No var
      'no-var': 'error',
      // Strict equality
      eqeqeq: ['error', 'always'],
      // Warn on large files
      'max-lines': ['warn', { max: 500, skipBlankLines: true, skipComments: true }],

      // --- Accessibility (jsx-a11y) ---
      'jsx-a11y/alt-text': 'warn',
      'jsx-a11y/anchor-is-valid': 'warn',
      'jsx-a11y/click-events-have-key-events': 'warn',
      'jsx-a11y/no-static-element-interactions': 'warn',
      'jsx-a11y/aria-props': 'error',
      'jsx-a11y/aria-role': 'error',
      'jsx-a11y/role-has-required-aria-props': 'error',

      // --- Code quality (sonarjs) ---
      'sonarjs/cognitive-complexity': ['warn', 15],
      'sonarjs/no-duplicate-string': 'off',
      'sonarjs/no-identical-functions': 'warn',
      'sonarjs/slow-regex': 'warn',
    },
  },
  {
    files: ['**/*.test.ts', 'src/test/**/*.ts'],
    rules: {
      'max-lines': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      'sonarjs/cognitive-complexity': 'off',
    },
  },
]);

export default eslintConfig;
