import { defineConfig, devices } from '@playwright/test';

// SALT-001 boot check (contracts/boot-check.md). Runs against the production build in dist/,
// so `vite build` must run first (npm run check:boot / npm run check do that).

// Software WebGL. WP01's probe: default headless (headless shell) with these two args gives
// WebGL2 on ANGLE/SwiftShader; channel 'chromium' (new headless) is an equivalent fallback.
const swiftshader = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  workers: 1, // software WebGL is CPU-heavy; serial runs are more reliable
  retries: 0, // a flaky boot is a finding, not something to retry away
  timeout: 90_000, // worst case per test: 45 s ready + 15 s play + 15 s observation + navigation
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: swiftshader },
  },
  // --strictPort: fail fast on a port collision instead of silently testing something else.
  webServer: [
    {
      command: 'npx vite preview --port 4173 --strictPort',
      url: 'http://localhost:4173/',
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      // Sub-path deployment: dist/ is built with base './', served here under /saltline/.
      command: 'npx vite preview --port 4174 --strictPort --base /saltline/',
      url: 'http://localhost:4174/saltline/',
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
