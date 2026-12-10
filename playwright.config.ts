import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 8766); // another checkout's tests can hold the usual port

/**
 * End-to-end tests: the real app in Chromium, with a fake microphone that plays
 * synthesized strums (e2e/fake-mic.ts). They run side by side, each test in a page of its own,
 * on a little over half the cores (8 of 14 here: about a minute, against six one at a time).
 *
 * The audio is real-time, so with that many pages a strum is now and then heard late (one test
 * in about 180, measured). A test that fails is tried once more, and reported as flaky if it then
 * passes. `--workers=1 --retries=0` runs them one at a time, with nothing forgiven.
 *
 * On GitHub's 4-core machines they run one at a time, cut into parts that each have a machine
 * of its own (see .github/workflows/ci.yml).
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env.CI ? 1 : '60%',
  timeout: 60_000,
  retries: 1,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Audio must run without a click first.
        launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
      },
    },
  ],
  webServer: {
    // Vite's dev server: the tests also load the app's own modules (and src/common/audio/testing/synth.ts) by path.
    command: `npx vite --port ${PORT} --strictPort --bypass-lock`, // even while a dev server of its own runs
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
