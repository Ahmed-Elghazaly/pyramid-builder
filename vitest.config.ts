import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Canvas drawing and DOM wiring are exercised by the Playwright tests in
      // e2e/; the physics, game rules and pure helpers they call are covered here.
      exclude: [
        'src/main.ts',
        'src/ui/**',
        'src/render/HaulScene.ts',
        'src/render/LeverScene.ts',
        'src/render/ForceChart.ts',
        'src/render/figures.ts',
        'src/physics/index.ts',
      ],
      thresholds: { lines: 95, functions: 95, branches: 90, statements: 95 },
    },
  },
});
