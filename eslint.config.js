import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: ['dist/', 'coverage/', 'test-results/', 'playwright-report/', 'docs/'],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: { ...globals.browser },
    },
    rules: {
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    // Der Core kennt keine Oberfläche (C-01): kein DOM, keine Zeit, kein Zufall direkt.
    files: ['src/core/**/*.ts'],
    languageOptions: {
      globals: {},
    },
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'Core darf nicht auf das DOM zugreifen (C-01).' },
        { name: 'document', message: 'Core darf nicht auf das DOM zugreifen (C-01).' },
        { name: 'localStorage', message: 'Persistenz gehört nach src/storage.' },
        { name: 'setTimeout', message: 'Zeit nur über injizierte Dienste (C-01).' },
        { name: 'setInterval', message: 'Zeit nur über injizierte Dienste (C-01).' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Zufall nur über injizierte Quelle (C-01, C-72).' },
        { object: 'Date', property: 'now', message: 'Zeit nur über injizierte Dienste (C-01).' },
      ],
    },
  },
  {
    files: ['eslint.config.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: ['tests/**/*.ts', '*.config.ts', 'eslint.config.js'],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
);
