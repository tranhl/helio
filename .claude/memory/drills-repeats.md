---
name: drills-repeats
description: Repeats in Drills, a run played 1x to 8x through with no stop, built 2026-12-16; whose calls, the join rule each exercise follows, what saved data depends on, and what was left open
metadata:
  type: project
---

**Repeats**, in the Drills run's settings, plays the exercise on the stage several times through in one run: one count-in, one plan, the click steady across each join. Built on 2026-12-16.

The user's words: "A 'repetitions' option would make sense for higher BPM/notes to a click combinations so that the run doesn't end after 5 seconds", and "One thing we need to consider is how we're going to display things visually when there's a ton of reps/notes in a walk." On 2026-12-14 they said "Let's leave the repeats for now", and on 2026-12-16 they asked for it. Everything below was the agent's call, made from a brief, and is open to change:

- A Stepper from 1x to 8x, beside Notes to a click and Tempo, with values written as Rhythm's are ("4×"). 1x is the run exactly as before. Each exercise keeps its own.
- The join follows the way the exercise already turns at its far end. The plain walk plays the low E group once, as it plays the high e at the turn, and the next time starts on the A string. A walk reversed or mirrored plays the low E group both ways, as at the high e, so reversed on one string the note at the turn is played twice in a row, as it already is at the high e. That goes against "no note twice in a row at a join", which the brief also asked for. Copying the high e won; it's the user's to change. Up the neck, each time through starts again from the fret picked, down from the low E, and nothing is dropped. A scale up and back plays its lowest note once. Since 2026-12-19 a scale in threes, fours or thirds plays it both times, the user's pick: see [[scale-groups-on-the-click]].
- The stage is drawn "one round at a time", the pick made in design Round 5. The tab is the whole run. The neck holds the time through at the line plus the first group of the next. The line over the neck says "Repeat 2 of 4" as a fact of its own. The map shows the current time through under a row of every time through, each group a sliver. The run's length (m:ss) shows only from 2x, so the meter at 1x reads exactly as before.
- This run puts each time through in a fold, closed to start with, with its count and a row of ticks; the rows line up note for note. A History row for a run played more than once has a row of ticks for each time through and "4× through".
- Today's walk block sets the walk back to 1x when it opens Drills, as it already resets the walk's pattern, fret and note value. A remembered 4x would otherwise make Today's block four times longer without the player choosing it.

**Why:** a fast click with sixteenths ends a walk in seconds. Joining the way the exercise turns keeps a run several times through the same exercise the player already knows, with nothing new to learn at the join.

**How to apply:**

- Saved data: `repeats` is optional on the picks (`helio:drills:v1`, under `spider` and `scale`) and on a saved run (`helio:drill-runs:v1`). It's 2 to 8, and missing means once through; anything else reads back as once. It's never written at 1x, so picks and runs from 1x match what was saved before, byte for byte. The ladder key doesn't include it: every times through shares the exercise's ladder, and a run is judged over all its notes by the usual rule.
- History rebuilds a run's times through from its exercise (`repeatsOf`). If the join rule or an exercise's notes ever change, an old run with repeats no longer matches, and it's drawn as one strip, not misdrawn. Keep that fallback.
- The join rule lives in `src/drills/repeats.ts`, applied to the run as built once (`spiderRun` and `scaleHalves`). The in-place walk across strings already goes down and back several times inside `spiderRun`, bouncing off the low E by this same rule, so a walk played twice through is the same walk as one with more laps.
- Preview steps through once.
