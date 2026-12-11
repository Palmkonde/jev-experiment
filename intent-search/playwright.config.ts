// Browser tests: bun run test:e2e (first time: bunx playwright install chromium).
import { defineConfig } from '@playwright/test';

// Its own ports, so that a dev server already running is left alone.
const PORT = 5188;

export default defineConfig({
  testDir: 'e2e',
  // .pw.ts, not .test.ts or .spec.ts: Vitest would pick those up.
  testMatch: '**/*.pw.ts',
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: { command: `next dev -H localhost -p ${PORT}`, url: `http://localhost:${PORT}`, env: { TOKENIZER_PORT: '8788' } },
});
