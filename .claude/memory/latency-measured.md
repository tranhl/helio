---
name: latency-measured
description: A run is timed by the browser's latency plus a timing offset; the player's own wins, else it's measured from the click the mic hears; what was measured, the Settings design the user asked for, and what nobody has checked
metadata:
  type: project
---

A run (Drills, Today, Rhythm) is timed by the browser's reported latency plus a timing offset. The offset is the first of these there is: the player's own (`timingOffset`, set in Settings by hand or by playing), the click's round trip as the microphone hears it in that run, the last one a run measured (`timingMeasured`), nothing. `RunLatency` in `src/common/audio/latency.ts` does it; `docs/timing.md` has the method and its sources.

**Why:** on 2026-12-12 the user said they were getting fewer greens in Drills since the pick detection changed, and asked whether end-to-end latency was allowed for. It wasn't. A capture of 2026-12-10 from their machine (a MacBook Pro, Chrome, built-in speakers and microphone, 44.1 kHz) had the browser reporting 31 ms where a cue came back 89 ms after it was played, three times of three. So a note on the click read 58 ms late. Before the picker fix every note had read 6 to 9 ms early, which hid some of it. The user then approved timing notes "against the click as the microphone hears it", and asked for a calibration section in Settings where the player picks a note against a metronome.

**The Settings design is the user's.** The first build was a section of sentences: a hint, a state line, a twelve-click calibration with a count-in and a result message. The user's answer, the same day: "I don't like the current design. Make it a simple a bar with a yellow line that indicates the offset of the system. Make the timing manually adjustable, in ms, and then the calibrate button should play the metronome and the timing indicator should automatically move based on playing." So the section is a bar with a line (the accent colour, as the noise gate's line on the level meter), a number of milliseconds with a button either side, and **Calibrate**, which plays the click while the line follows the picks. Don't bring the sentences back.

**How to apply:**

- **The player's offset winning over the click is my reading**, not the user's words: they asked for the offset to be adjustable, and an adjustment the click overrode would do nothing through speakers. **Reset** goes back to measuring. An offset set by playing takes the player's own lean for latency (people play a few tens of milliseconds ahead of a click); that is what they asked for.
- **Don't go back to the browser's figure alone.** If offsets lean one way again, ask for a `helioDiagnose()` capture of a Drills run (see [[captures-folder]]) and compare the reported latency with the canceller's delay for the click.
- **The offset is added to the browser's figure**, not kept as a whole latency, so that a change of device the browser does report still counts.
- **Two calibrations.** The Microphone section's **Calibrate** sets the noise gate. The Timing section's button reads Calibrate too, and is named "Calibrate timing" for a screen reader. Keep the ids apart (`micCalibrate`, `timingCalibrate`).
- **A calibration times its picks by the browser's figure only**, never by `RunLatency`: the offset is what's left over.
- **Drawing still goes by the browser's output latency** (`src/common/audio/sync.ts`). The measure is of the way out and the way in together, and can't be split.
- **In the end-to-end tests the browser's audio slips a block, 10 ms, now and then** when they run side by side. A test that compares two times across such a slip needs that much room; the sums are held tight in the unit tests.
- **The fake microphone places a sound by its audio context's `currentTime`** (`e2e/fake-mic.ts`), which under load can be 100 ms stale: every sound placed in that one call then plays that much early, together. That is my reading of one failure, not something I measured. It was seen once, with the machine's load average at 11: a calibration's picks all landed 110 ms early, the offset followed them faithfully, and the Drills run after it read 114 ms late. The app was right and the test's clock was not; it passed on its retry. Don't loosen the app for it.
- **Nobody has checked** it by ear, on a phone, with headphones or Bluetooth, or on a Drills capture from the user's machine. Whether the user's greens came back isn't known until they say.
