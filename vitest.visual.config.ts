import { defineConfig } from 'vitest/config';

// Visual checks (Playwright-driven). Separate from vitest.config.ts so the
// default `npm test` and CI never try to launch a browser. Run via
// `npm run test:visual`, which builds dist/ first.
export default defineConfig({
  test: { include: ['tests-visual/**/*.test.ts'], fileParallelism: false, testTimeout: 60_000 },
});
