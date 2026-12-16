---
name: drills-tab-strip
description: The Drills stage since 2026-12-15, for the spider walk and scales alike, the run as tab stepping under a box fixed on a still line, a map of its groups, the whole run on the neck, This run as tab; what the user asked for, the three motions they turned down, which calls were mine, and the traps
metadata:
  type: project
---

The Drills stage was rebuilt on 2026-12-15 to Round 6 on the design canvas, "A tab strip under the neck" (boards TS-desk and TS-phone). The user's words: "I like the new drills tab layout design. Let's make it happen." The round was drawn in another session, after a study of another app's guitar screen (in `docs/research/`, not committed when this was written). The user then tried it and changed three things the same day.

The user's, by approving the boards:

- A line over the neck names the hand's place in words, and up the neck the fret of the next turn.
- The run is written as tab under the neck and moves under a yellow line that stands still, left of the middle. A number takes its grade's colour once heard.
- Under the tab, a map: a mark a group, the index finger's fret under each time across.
- Run over: the tab stops on the first note that went wrong, the neck counts each place (a tick, or how many weren't right and in time), and the map is the way round the run.
- This run writes the whole run as tab, a line a time across with its count.
- Phones: held upright the neck is a window on the hand, and goes once the run is over. On its side the stage has the tab and the map alone.

The user's, after trying it:

- The neck shows the upcoming notes again: "I still like being able to see the upcoming notes on the fret view. Add them back." The boards had the neck hold two groups only.
- Scales get it too: "Also add the tab view to the scales as well."
- The tab steps and rests on each note. It does not glide. A constant-speed glide was built and turned down: "The previous animation was better."
- The mark of the note to play is a box that stays on the line, and the whole tab moves under it: "Perhaps the whole tab should move, not the current active note? That would eliminate the jumpiness of the box." Before, the lit look jumped to the next number a step right of the line and slid back.
- No number is relit or unlit as it steps: "I don't like how the current note flashes active/inactive as it's transitioning. It makes the note hard to read."
- The box is white-filled: "I like the white filled box, keep it as part of the fixed box perhaps?" A see-through frame was built and turned down.
- The line never shows inside the box: "the yellow line very briefly pops into view when there isn't a note positioned over it, causing a small flicker."

Mine, so open to change:

- "Upcoming notes" is read as the neck as it was before the rebuild: the whole run on it, the rest quieter, played notes keeping their colour.
- "The tab view" on scales is read as the whole stage: the line over the neck, the tab, the map, the run-over state and This run. A scale's halves are "Up" and "Down" with the box's frets, and there is no "Next turn".
- A slide ends on the note's moment instead of starting there, and lasts 240 ms at most and half a note at most.
- The box's yellow ring is inside the box with no dark gap, unlike the board. With the gap, neither number read for about four frames mid-slide.
- The tab doesn't dim the groups away from the hand any more. Dimming switched a number's look with the step. The neck still dims them.
- Every spider walk gets the stage, in place as well as up the neck.
- The desktop board's other way, the tab alone with no neck, is not built.
- History's rows keep their tick strips.
- Between runs the tab moves by hand and the map is a slider.
- Preview moves the tab with nothing coloured, and leaves it where it ended.
- Where the tab stops: the first wrong or unheard note, else the first early or late one, else the first note.
- A stopped run shows as over on the stage, its unplayed notes as not heard. This run writes only a run played to the end.
- This run has 24 notes a line at most, 12 on a phone, so a scale's half takes as many lines as it needs.

**Why:** from fret 1 the walk up the neck is 216 notes. The tab gives the order, the neck the places. The user wants both whole.

**How to apply:**

- `StageRun` (`src/today/today.types.ts`) is the one shape: times through, passes, groups, notes. `spiderRun` builds the walk's, `scaleHalves` a scale's, and `repeatRun` (`src/drills/repeats.ts`) either exercise's as many times through as picked. The neck, the tab, the map and This run all read it. Don't add index sums to a component.
- The box holds a clipped copy of the notes in the dark ink. It must keep exactly the notes' positions and the track's transform and timing, so any change to how notes are placed or moved changes both. Between runs the copy follows the view's scroll timeline, and scroll events where a browser has none.
- Don't put the lit look back on a note, and don't make the tab glide. Both were tried and turned down.
- The stage's box rule is scoped to `.tab > .tab-box` because the Legend's swatch shares the class name.
- The browser tests find the note in the box by where it is, not by a class.
- History owns a global `.run-line` class (`src/trainer/history/history.css`), which is why This run's classes are `run-tab-*`.
- `TabStrip` has a `seeking` flag. Without it, a smooth scroll the strip starts itself reports the notes it passes as the player's, and the note at the line drifts.
- A script that drives the Drills store from the page must import the URL Vite served, with its `?t=`. Without it the import is a second store.
- Not checked: a real guitar, a real phone, touch scrolling, Safari, Firefox, a 120 Hz screen, a screen reader. The motion was measured frame by frame in headless Chromium only.
- See [[spider-walk-options]] for the walk itself, [[scales-in-drills]] for the scale and [[legend-top-right]] for the Legend's place.
