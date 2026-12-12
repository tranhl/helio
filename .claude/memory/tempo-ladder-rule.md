---
name: tempo-ladder-rule
description: The tempo ladder moves on two runs in a row either way; the rule is the user's, and "in a row" for the way down is my reading
metadata:
  type: project
---

The tempo ladder moves a step after two runs in a row: up after two clean ones, down after two that aren't. `climb` in `src/today/plan.ts` does it, and a rung keeps both counts (`clean`, `messy`).

**Why:** on 2026-12-13 the user asked: "Let's adjust the tempo ladder so that it's two failures or two cleans to move down or up the ladder." Until then one run that wasn't clean dropped a step.

**How to apply:**

- **"In a row" for the way down is my reading.** The user didn't say it; it mirrors the rule for the way up. A run of one kind starts the other's count over, so clean runs and ones that aren't, taking turns, leave the tempo where it is. If the user wants failures to add up across clean runs, that is a change to `climb` alone.
- **A ladder saved before has no `messy`.** `sanitizeLadder` reads it as 0. Keep that, or every player's ladders are dropped.
- **A ladder at 60 bpm with one run that wasn't clean is listed in Drills** (`climbed`), my choice, so that the first run on a ladder lists it whichever way it went, as it did before.
