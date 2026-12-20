---
name: unit-test-cost
description: Where the unit tests' time goes, measured 2026-12-20; the listening tests are 72%, the run waits for its longest file, and past that it's the CPU; more runs go in a new file
metadata:
  type: project
---

The user asked on 2026-12-20 which unit tests cost the most. Measured that day on the 14-core machine (10 fast cores and 4 slow), 464 tests in 77 files: about 1,050 s of CPU, about 1,097 s summed over the tests.

- The note-listening tests, `src/today/timing.*`, are 72% of it: the scale boxes 254 s, the walk with fingers kept down 211 s, across strings 130 s, wrong notes 102 s, `timing.test.ts` 48 s, up the neck 42 s. The chord-hearing tests in `src/common/audio` are 18% (194 s) and `src/tone` 7% (73 s). 370 of the 464 tests take under 100 ms; 37 tests are 90% of the time.
- A listening test plays whole runs as audio and runs the app's listener over them, frame by frame. One 45 s run takes 2.2 s: 38% is the test's guitar synth, 32% the 16384-sample spectrum of each frame, which the app takes too, and about 20% the listener itself. The cost follows the seconds of audio played.
- A file's tests run one after the other, so the whole run waits for its longest file. On 2026-12-19 I added the triplets runs to `timing.scale.threes.test.ts`, which doubled it to 101 s and made every full run about 102 s. Split into two files on 2026-12-20, the run is about 85 s (81 to 90 over four runs), and the longest file is fours, 79 s.
- Past that it's the CPU: 1,050 s over 14 workers is 75 s. Ten workers take as long as fourteen, the four slow cores adding little. Cutting files finer saves a few seconds at most. Going lower means less audio played (fewer runs: the user's call, it's coverage) or a cheaper synth.

**How to apply:** when adding runs to a listening test, put them in a file of their own once the file would pass about a minute, and time the full run before and after. Locally the full run is rarely needed: see [[local-checks-changed]].
