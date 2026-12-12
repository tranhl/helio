---
name: click-loudness
description: The metronome's click is as loud as its sound allows; making it as loud as a cue means making it a held tone, which is the user's call
metadata:
  type: project
---

The metronome's click and the sound cues share one level (`cueLevel` in `src/common/audio/cues.ts`), and both clicks peak at 0.9 of full scale, as the loudest cue does. By ITU-R BS.1770 the click is still 10 to 11 dB quieter than the countdown's tick. No gain is left to give: more level clips.

**Why:** on 2026-12-12 the user said the click was "too soft on mobile" and asked to "aim for the same loudness as the sound cues". Earlier that day they had the cues made 12 dB louder. The click rings for 6 ms and the tick is held for 30, and a sound that short is only as loud as the energy in it. Measured, the click reaches the tick's loudness only with about 20 ms held at full strength, which makes it a beep like the cues. The click was made a short woody tick on purpose (2026-12-08, after the Pro Tools click), so its sound was left alone. Stopping there is Claude's choice, not the user's: they have not said whether a longer click would be welcome.

**How to apply:**

- Asked to make the click louder still, don't raise `PEAK` or add gain. The route is its shape (a longer ring, or a hold), and that changes how it sounds: put the figures to the user first. A ring of 15 ms is worth about 3.5 dB, a 10 ms hold about 5.5.
- The slider's top third does nothing for the cues or the click: both are at their loudest from 65% up. Only the notes the app plays still follow it.
- Tests set the click's level at the mic by dividing by its peak (`0.1 / 0.9`), so a change of peak means a change there. A louder click also makes a click with a note over it easier to find: at one fixed level `replay.test.ts` began keeping such a hearing as the click's echo, and its level was brought back to what it was at the mic.
- `src/common/audio/testing/loudness.ts` is the BS.1770 measure. It is for the tests: nothing in the app measures loudness.
