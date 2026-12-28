---
name: local-checks-changed
description: Local unit checks run `vitest run --changed`, the user's ask from 2026-12-20; what it saves, the two tests it can't see, and why the browser tests have no equal
metadata:
  type: feedback
---

Run the unit tests locally with `npx vitest run --changed` (through devbox). It runs only the test files that import a file changed since the last commit. The user asked for it on 2026-12-20, to speed up the local loop: "Perhaps when running local checks, use the `--changed` flag where possible?" It was their answer to a per-file test cache I had offered to build, which wasn't built.

**Why:** the full unit run was about 100 s on 14 cores when this was measured (about 35 s since the test synth was made faster: see [[unit-test-cost]]), and most changes reach few tests. Measured on the three commits of 2026-12-19: the last one alone, 4 files in 1 s; the last two, 4 files in 2 s; all three, 23 files in 88 s. The third changed a scale's notes, which the listening tests play (16 of the 23 files are `src/today/timing.*`). So it saves nearly everything unless the change reaches the listener or what it's played (`plan.ts`, `exercises.ts`, `scale.ts`).

**How to apply:**

- With work uncommitted: `npx vitest run --changed`. With commits not yet pushed too: `npx vitest run --changed origin/main`. `npx vitest list --changed --filesOnly` names the files it would run. On a clean tree it runs nothing and passes.
- It follows imports, as Vite sees them, so a type-only import doesn't count (the type check covers those) and a file a test reads from disk isn't seen. Two tests read from disk: `src/ui/contrast.test.ts` reads `src/ui/base.css`, and `src/common/theme.test.ts` reads that and `index.html`. When either file changes, run those two by name as well. They take milliseconds.
- A change to `package.json` or to the Vitest or Vite config reruns every test by itself.
- The full unit run is CI's, on every push. Leaving it out locally is my reading of "where possible".
- The browser tests have no equal. Playwright's `--only-changed` sees a change to a spec file or what it imports, not one to the app: for the same three commits it listed the two spec files they edited, 16 tests, though `src/` had changed under most of the others. While working, run the spec files for the area changed. Before a commit, the whole browser run (about 96 s then, about 62 s since 2026-12-28: see [[dev-loop-speed]]), as before; keeping that is my call.
- A finer cache for the browser tests was estimated and set aside. Every page loads the whole app, and 283 of its 408 files are reachable from the shell around the views, so a cache by the views a spec visits would have rerun everything for 12 of the last 14 commits.
- The type check and the build (1 s) run whole. The type check keeps a cache since 2026-12-27 and takes about 2 s once warm.
