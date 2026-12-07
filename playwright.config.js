import { defineConfig, devices } from '@playwright/test';

// SALT-001 boot check (contracts/boot-check.md) and WP02 screenshot scenes (contracts/visual.md).
// The `weapons` project is the weapon-switching mission's coverage of the new rules in the real
// game (tests/e2e/weapons.spec.js).
// Runs against the production build in dist/, so `vite build` must run first (npm run check:boot /
// npm run check do that).

// Software WebGL. WP01's probe: default headless (headless shell) with these two args gives
// WebGL2 on ANGLE/SwiftShader; channel 'chromium' (new headless) is an equivalent fallback.
const swiftshader = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

// Opt-in hardware path. `PLAYWRIGHT_GPU=1` renders on the local NVIDIA card through EGL instead of
// SwiftShader, which is much faster for exploratory runs. It is opt-in and never the default
// because it renders different pixels: the references in tests/visual/__screenshots__/ and the
// tolerances measured from them (threshold 0.02, the two pixel caps) are SwiftShader-exact, so a
// GPU run must never be used to refresh references or to prove NFR-003. Measured on this host:
// the args below reach ANGLE (NVIDIA Corporation, Quadro K2200/PCIe/SSE2, OpenGL ES 3.2).
const gpuEgl = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'];
const useGpu = process.env.PLAYWRIGHT_GPU === '1';
const launchArgs = useGpu ? gpuEgl : swiftshader;
if (useGpu) {
  console.warn(
    '[playwright] PLAYWRIGHT_GPU=1: rendering on the local GPU. Visual references and their ' +
      'tolerances are SwiftShader-exact, so visual/replay comparisons and any snapshot refresh ' +
      'are invalid in this run.',
  );
}

export default defineConfig({
  testDir: 'tests/e2e',
  // Explicit projects so each safety-net concern can run and be refreshed on its own, e.g.
  // `npx playwright test --project visual` before WP04 adds package.json scripts.
  // Playwright's implicit project (`testMatch: '**/*.spec.js'`) would run everything at once.
  // The replay project's spec is WP03's deliverable: "no tests found" until then is expected.
  // The stats project (WP01) compares render stats with tests/fixtures/render-stats.json; it is
  // refreshed only by `STATS_REFRESH=1` (contracts/refresh-protocol.md), never by a normal run.
  projects: [
    { name: 'boot', testMatch: 'boot.spec.js' },
    { name: 'visual', testMatch: 'visual.spec.js' },
    { name: 'replay', testMatch: 'replay.spec.js' },
    { name: 'stats', testMatch: 'stats.spec.js' },
    { name: 'weapons', testMatch: 'weapons.spec.js' },
  ],
  // Boot tests are independent (D5): running them together brings the boot check from ~85 s
  // serial to ~38 s (measured: 37.7 s reviewer-run, 38.2 s in the WP02 Activity Log). Each boot
  // test kills its own browser, so parallelism does not share state.
  fullyParallel: true,
  // Software WebGL is CPU-heavy; measured on the owner's 64-core machine (Activity Log).
  // PLAYWRIGHT_WORKERS is the escape hatch for other machines.
  workers: process.env.PLAYWRIGHT_WORKERS ? Number(process.env.PLAYWRIGHT_WORKERS) : 3,
  retries: 0, // a flaky boot is a finding, not something to retry away
  timeout: 90_000, // worst case per test: 45 s ready + 15 s play + 15 s observation + navigation
  reporter: [['list']],
  // References live outside testDir and are created or replaced only by an explicit
  // `--update-snapshots` run (`npm run test:refresh` once WP04 owns scripts). A normal run
  // compares against them and fails when one is missing or different; it never writes files.
  snapshotPathTemplate: 'tests/visual/__screenshots__/{arg}{ext}',
  updateSnapshots: 'none',
  ignoreSnapshots: false,
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: launchArgs },
    deviceScaleFactor: 1,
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
