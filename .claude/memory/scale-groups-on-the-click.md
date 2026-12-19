---
name: scale-groups-on-the-click
description: A scale's groups and the click, decided 2026-12-19; triplets for Threes only, the turn note played twice in threes, fours and thirds; whose calls and what saved data depends on
metadata:
  type: project
---

A scale in threes, fours or thirds is built so that a group can sit on each click. Two parts, both picked by the user on 2026-12-19 from options put to them:

- **Triplets** (three notes to a click) are in **Notes to a click** for a scale in **Threes** alone. The user's report: "Because thirds are played in three per click, the eighths and sixteenth settings causes the thirds to become out of sync with the metronome", and their suggestion: "add an option to the notes per click that is exclusive to the thirds scales setting". They meant Threes; they confirmed it. They picked "Triplets, for Threes only" over Threes always in triplets and over triplets for every pattern. Eighths and sixteenths stay on the list for Threes, and picking Threes doesn't change the note value.
- **The turn note is played twice** in threes, fours and thirds: 6 7 8, then 8 7 6. Before, the top note was played once and the first group down was a note short, which put the whole way down a note off the click in any note value (fours in sixteenths: 14 of 14 groups on a click up, 1 of 14 down). The user picked this over leaving the turn alone. The same goes for the lowest note where a repeat starts over. Up and back (straight) keeps its single top note and single lowest note.

Measured after the change, box 1: threes in triplets, fours in eighths or sixteenths, thirds in eighths, every group starts on a click, up and down, each time through.

My calls, not asked about:

- Leaving Threes while on triplets puts the scale back on eighths (the option text the user picked said so). A saved pick, run or ladder key with triplets and anything but a scale in threes doesn't read back: the pick becomes eighths, the run and the key are dropped.
- Triplets sit between Eighths and Sixteenths on the list, by notes to a click.

**Why:** a pattern of groups is practised to feel each group against the beat. A group that drifts across the click is harder to play and to judge by ear.

**How to apply:**

- `noteValuesFor` in `src/today/plan.ts` is the one rule for which note values an exercise has. The dropdown, the picks, saved runs and ladder keys all read it. A new note value or a new exercise goes through it.
- The ladder key for threes in triplets is `scale:<box>:threes/triplets` (with `@<key>` before the slash out of G). It's a ladder of its own, starting at 60 bpm (as fast as eighths at 90). Today plays threes in eighths, on `scale:<box>:threes`, as before.
- Saved runs: a scale in threes, fours or thirds saved before 2026-12-19 is a note shorter (box 1 threes 89, now 90). History draws a run played once from its offsets, so it's unaffected. One with repeats no longer matches what Drills plays and is drawn as one strip (see [[drills-repeats]]). Keep that fallback.
- Not asked: Today's scale block still plays Threes in eighths, where its groups don't start on the click. Triplets there would move the block to another tempo ladder, so it's the user's call (see [[confirm-design-decisions]]).
- The listener: in triplets at 100 bpm (five notes a second) with each string ringing on, up to three notes of 84 to 90 are missed, on the way up and never the turn note. Sixteenths at 80 bpm miss the same notes, so it's the speed. The run still counts as clean. A fix would be audio work: see [[research-before-audio-dsp]].
