---
name: research-before-audio-dsp
description: Before building any audio signal processing, research how the field already solves it and build on a trusted technique, not a home-made one
metadata:
  type: feedback
---

Before building or reworking any audio signal processing (placing onsets and timing them, reading pitch and chords, cancelling echo, filtering, handling tone), research first how it is already done, and build on a technique the industry trusts.

**Why:** on 2026-12-12 the user said: "research should be conducted before building any audio signal processing features. We need to use industry trusted techniques for the best user experience." It followed the finding that the app's own way of placing a note's start read every note about 7 ms early (see [[note-timing-windows]]). A search then showed that its measure is a known one (a short average over a long one, STA/LTA in seismology) which its own field treats as a trigger and not as a clock, and pairs with a second step that pins the time. Transient shapers and music onset detectors split the job the same way.

**How to apply:**

- Search before designing. Look at audio engineering (transient shapers, compressors, plugins), at music information retrieval (librosa and the like, the ISMIR and DAFx papers), and at neighbouring fields with the same problem (seismology and ultrasonic testing for arrival times, telephony for echo).
- Tell the user what was found, with its sources, before building.
- Name the technique where it is used, in the code's comment and in `docs/`, so a later session can look it up.
- The tests still decide. A trusted technique is where the work starts; it is measured on the app's own cases, and on real recordings where `captures/` has any (see [[captures-folder]]), before it replaces anything.
- My reading, not the user's words: this covers a rework of existing processing as much as a new feature, and changing one constant's value doesn't need a search.
