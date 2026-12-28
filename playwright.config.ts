import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 8766); // another checkout's tests can hold the usual port

/**
 * End-to-end tests: the real app in Chromium, with a fake microphone that plays
 * synthesized strums (e2e/fake-mic.ts). They run side by side, each test in a page of its own,
 * one to a core (14 here).
 *
 * The audio is real-time, so a run takes the tests' own seconds, shared among the workers (see
 * docs/tests.md), and with that many pages a strum is now and then heard late. A test that
 * fails is tried once more, and reported as flaky if it then passes. `--workers=1 --retries=0`
 * runs them one at a time, with nothing forgiven.
 *
 * On GitHub's 4-core machines they run one at a time, cut into parts that each have a machine
 * of its own (see .github/workflows/ci.yml and scripts/e2e-shard.ts).
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env.CI ? 1 : '100%',
  timeout: 60_000,
  retries: 1,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // A trace is recorded of a test's second try only. Recording one of every test, to keep a failure's, took half the
    // processor time of a whole run (476 s of it against 243). `--trace on` records every test again.
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Audio must run without a click first. And it goes nowhere: the browser keeps its own
        // clock for it and opens no stream to the machine's sound output, which GitHub's
        // machines don't have. So nothing is heard while the tests run, and they run here as
        // they do there. Take the second flag out to hear a test.
        launchOptions: { args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] },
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
