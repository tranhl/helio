---
name: scale-box-1-flake
description: The box 1 clean-run test in e2e/scale.spec.ts is a known timing flake; don't raise it with the user again
metadata:
  type: project
---

In `e2e/scale.spec.ts`, the box 1 clean-run test (it waits on `#boxClean1`) fails now and then for timing, alone or under load. It is known. Don't ask the user about it again.

**Why:** the user said so in December 2026, after it had been raised more than once.

**How to apply:** `playwright.config.ts` retries a failed test once and reports it as flaky. Say so in a report when it happens, in a line, without treating it as news. A failure that repeats on the retry is real.
