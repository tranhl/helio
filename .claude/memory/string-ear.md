---
name: string-ear
description: How a chord's strings are told to ring or not (evidence from each string's own partials, weighed by learned points), what was tried, the limits, and how to check a change with the fuzzer and the real recordings
metadata:
  type: project
---

`StringEar` (`src/common/audio/string-ear.ts`) says whether each string of the chord on screen rings. It weighs the harmonics that only that string can make and calls a string ringing, silent or in doubt. `docs/listening.md` has the method and its sources. Built 2026-12-17.

**Why:** the old check looked for each string's own note over a fixed share of the loudest. On the user's guitar Em was told "the G string isn't sounding" again and again. A guitar's body resonates near 200 Hz and takes the energy out of the G string's note within a third of a second, while its harmonics ring on. The user said they were having trouble with the 8 beginner chords alone, asked for research and "a more robust fix" instead of another threshold, and suggested fuzzing. My reading: a wrong "isn't sounding" is worse than waiting a moment, so doubt is a third answer.

**How to apply:**

- **Judge a change with the fuzzer**, before and after: `npm run fuzz` (about 6 minutes, all cores), `--every 10` for a quick look. It isn't part of CI, at the user's request. Its figures from 2026-12-17 are in `docs/tests.md`. It compares two judges. It doesn't say how often a real guitar is misheard.
- **Then with the real recordings** in `captures/` ([[captures-folder]]): on the Em one (7 strums) the old check counted 6 on Normal, half of them only a second or more after the strum, and 3 on Strict. This one counts all 7 on both, at about 0.6 s. The D one keeps its 4 true strums.
- **Don't go back to one partial a string.** Lowering the old threshold let left-out strings pass. Taking the loudest of a string's partials, or counting how many are there, let a lightly driven amp vouch for a deadened string. Adding up learned points did better than both.
- **Wait the strike out.** A deadened string sounds as it's struck: judging from the first frames passed 40% of them. A frame counts only once its audio begins after the strike, so a chord counts about 0.54 s after the strum, 0.2 s later than before. That is the price, and it is why Challenge mode's grace period went from 0.35 to 0.65 s. The change is still timed from the strum.
- **In Rhythm, frames before the strings can be told must not vote.** At 80 to 90 bpm in quarters they outnumber the rest of each beat, and a silent string passed as "can't tell".
- **A distorted tone keeps the old check**: the amp makes partials no string did.
- **The points are learned from simulated guitars** (`npm run fuzz:learn`). Learning them again moves them a little each time the simulation changes. Recordings of real strums with a known string left out would be a better teacher. None exist yet.
- **Known limits:** the E shape's maj7 with the high e a fret low still passes (it's the chord's own seventh, an octave up), as do Gmaj7 and G for each other. An extra open string passes in about 8%: the new evidence helped there on open chords only, so it wasn't used. Quick strums (under 0.65 s apart) are heard as one, so a deadened string passes there about as often as it did.
