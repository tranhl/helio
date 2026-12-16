---
name: practice-slowest-most
description: Practice in Chords picks by measured change time, the slowest chords most; the user's rule, which replaced spaced repetition; which details are my calls
metadata:
  type: project
---

Practice in the Chords view picks the next chord by how slow each has been lately: the chance is the chord's recent change time squared (`src/trainer/history/lately.ts`).

**Why:** until 2026-12-17 it used spaced repetition after SM-2. That counts a right answer as right however long it took, and in Practice nearly every answer is right, so a slow chord came up no more than a quick one. The user felt they weren't getting enough of the chords they're slow at. I offered to add a "right but slow" grade to the schedule, and they asked for something simpler: "I think it should just prioritize the quantitatively slowest chords first. Like a weighting system of sorts."

**How to apply:**

- Don't bring intervals, ease or due dates back. The measured time decides.
- **My calls, open to change:** time squared (in simulation, two of eight chords three times as slow get 54% of a run; 41% unsquared and 62% cubed, which leaves about one quick chord out of each run of 32); the middle of the last five times; a miss or a skip counts as twice as slow until the chord is played, because a skip has no time; a chord never played counts as slow as the slowest.
- It's a draw, not a strict queue: "slowest first" taken literally would cycle through the same three chords.
- The times come from the saved runs (`helio:runs:v1`), not from the chord records, so runs saved before the change count. A record (`helio:chords:v1`) now holds only tallies. The old fields (`ease`, `interval`, `last`, `lapses`) are dropped as they're read.
- History lists the chords in the same order with the same time, so what Practice does can be checked there. A chord over 1.5 times the player's middle one isn't called Solid, also my call.
