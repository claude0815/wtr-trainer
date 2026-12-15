import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      // Reine Logik. DOM-Module (src/ui) werden mit Playwright getestet.
      include: ['src/core/**/*.ts', 'src/formulapr/**/*.ts', 'src/lcd/**/*.ts', 'src/ui/dpad.ts'],
      reporter: ['text', 'html'],
      thresholds: {
        // N-51: Testabdeckung des Core ≥ 90 % (Zeilen).
        'src/core/**/*.ts': { lines: 90 },
      },
    },
  },
});
