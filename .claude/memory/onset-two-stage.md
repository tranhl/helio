---
name: onset-two-stage
description: A note's or strum's start is placed in two stages, a step-up trigger then an AIC picker; the trigger alone read 7 ms early, and a narrow measure alone is too jumpy
metadata:
  type: project
---

`locateOnset` in `src/common/audio/listener.ts` places a strum or a note in two stages. The trigger is the step up in the attack band, the next 10 ms against the 20 ms before: its first step within 60% of the biggest says which 10 ms the attack is in. The picker (`pickStart`, the AIC picker) then takes the sample in that stretch that best splits the audio into what came before and the attack. `docs/timing.md` has the method and its sources.

**Why:** until 2026-12-12 the trigger's point was taken as the start. A step that looks 10 ms ahead is already 82% of its peak 9 ms before a note out of silence, so every note read early: 9 ms out of silence, about 7 ms on average over a walk, and 6 to 9 ms on the one real recording in `captures/`. The day before, the user had tightened the note windows to 21 and 42 ms ([[note-timing-windows]]), which made 7 ms a third of the green window. They questioned the step itself and asked for research ([[research-before-audio-dsp]]). Seismology treats this kind of trigger (STA/LTA) as a crude clock and pairs it with a picker.

**How to apply:**

- Keep both stages. A narrow measure with no trigger was tried and failed: a 1 or 2 ms look-ahead on its own, or a transient shaper's fast and slow envelope followers on their own, failed 8 to 19 unit tests and misplaced notes by up to 60 ms, worst through distortion.
- Two other pickers did about as well as AIC in the second stage: each millisecond alone against the 20 ms before, and a fast envelope over a slow one, sample by sample. AIC was the most exact, and it is the one with a literature.
- A known limit, not fixed: the trigger can place an up strum over a ringing chord on its second string, 10 to 25 ms late, when the first string's step is under 60% of the biggest. That is about one strum in eight in the hard conditions of `src/rhythm/rhythm.test.ts`, and all three of its up strums through high gain. Before the second stage, the early reading hid about 9 ms of each such miss. The user's view on 2026-12-12: a distorted tone may get its own detection module, chosen by the tone setting.
- The tests' limits hold the fix in place: a sound out of silence within half a millisecond (`src/common/audio/onset.test.ts`), single notes and walks to a median under 3 ms, strums to a median under 2 ms. A test that asserted a click left in spoils note timing by more than 15 ms now asserts more than 10: 9 ms of the old figure was the early reading.
- There is no truth to judge a real recording by. On the one in `captures/` (30 s, 11 onsets, made 2026-12-10), three unrelated pickers agreed with each other to about half a millisecond on the 9 clear onsets, and that agreement is the evidence.
- To try a variant of the detector, don't edit `listener.ts`: the user's preview reloads on every source edit. Run Vitest with a scratch config whose plugin swaps `locateOnset` as the module loads.
