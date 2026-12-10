---
name: lesson-0-restrum-gap
description: Open product decision: lesson 0 doesn't always follow a chord strummed again while it still rings; don't fix it in passing
metadata:
  type: project
---

Open decision, as of 2026-12-11. In lesson 0 (barre basics), after a fret is picked by hand, strumming the chord that still rings from before isn't always followed. The lesson acts once on a chord it hears: see "once each time it settles" in `src/learn/lessons/basics/basics.svelte.ts`.

A trial that re-armed the lesson on every strum onset fixed that, but an audio glitch then undid a fret picked by hand, in 1 run of 24. So the lesson was left alone, and its test now strums a barre not yet played (commit `0e5c66b`).

**Why:** the fix trades one small fault for another, which is the user's choice. They were told on 2026-12-11 and haven't chosen.

**How to apply:** don't change this in passing. If the user takes it up, start from the trial above.
