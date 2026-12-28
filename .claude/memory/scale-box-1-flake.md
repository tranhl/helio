---
name: scale-box-1-flake
description: The box 1 clean-run test in e2e/scale.spec.ts was a known timing flake the user didn't want raised again; its cause was found and fixed on 2026-12-27, so a failure now is news
metadata:
  type: project
---

In `e2e/scale.spec.ts`, the box 1 clean-run test (it waits on `#boxClean1`) failed now and then for timing, alone or under load. The user said in December 2026, after it had been raised more than once, not to ask about it again.

On 2026-12-27 its cause showed, when the browser tests stopped recording a trace of every test ([[e2e-fake-clock]]) and it began to fail most runs: the test picked each note as soon as Playwright got to it, over the one before, which rings for 0.3 s before it's damped. A note picked over one still ringing can be heard wrong. Slow tests left gaps long enough by luck; quick ones didn't. Each note is now let ring out (`page.waitForTimeout(300)`), and it passed 14 times in 14 run 14 at once, and in each of 15 whole runs the next day.

**How to apply:** it is no longer a known flake. If it fails, look at it as any failure ([[e2e-first-try-failures]] has the usual causes). `playwright.config.ts` still retries a failed test once and reports it as flaky.
