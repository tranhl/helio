---
name: note-timing-windows
description: Single notes are graded by 21 and 42 ms windows, 30% tighter than a strum's 30 and 60
metadata:
  type: project
---

A single note (the spider walk in Drills and in Today, and Today's scale) is green within 21 ms of its time and blue within 42 ms: `NOTE_TIGHT` and `NOTE_CLOSE` in `src/today/timing.ts`. A strum in Rhythm keeps 30 and 60 ms: `TIGHT` and `CLOSE` in `src/rhythm/rhythm.ts`. A run is clean with 90% of its notes right and within the blue window, so the tempo ladder got harder to climb with it.

**Why:** on 2026-12-11 the user said the timing windows for drills were "a bit too lose, particularly for the best 'green' score", and asked for them to be 30% smaller. They said "drills". Tightening Today's scale with the walk, and leaving Rhythm's strums alone, is Claude's reading: the walk and the scale are graded by one function and share one legend.

**How to apply:**

- Saved Drills runs keep offsets, not grades, so they are graded again by whatever the windows are now. Runs played before the change show lower scores than they did then, and some lose their *clean*.
- The timer's own error matters at these sizes. It read every note about 7 ms early, a third of the green window, until the locator was given a second stage on 2026-12-12: see [[onset-two-stage]]. Offsets saved before then lean about 7 ms early against ones saved since.
