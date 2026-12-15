---
name: drills-tab-strip
description: The spider walk's stage in Drills since 2026-12-15, a neck holding two groups, the run as tab under a line that stands still, a map of its groups, and This run as tab; what the user approved, which calls were mine, and the traps
metadata:
  type: project
---

The spider walk's stage in Drills was rebuilt on 2026-12-15 to Round 6 on the design canvas, "A tab strip under the neck" (boards TS-desk and TS-phone). The user's words: "I like the new drills tab layout design. Let's make it happen." The round was drawn in another session, after a study of another app's guitar screen (in `docs/research/`, not committed when this was written).

The user's, by approving the boards:

- A line over the neck names the hand's place in words, and up the neck the fret of the next turn.
- The neck holds only the group being played and the next.
- The run is written as tab under the neck and moves under a yellow line that stands still, left of the middle. A number takes its grade's colour as it passes.
- Under the tab, a map: a mark a group, the index finger's fret under each time across.
- Run over: the tab stops on the first note that went wrong, the neck counts each place (a tick, or how many weren't right and in time), and the map is the way round the run.
- This run writes the whole run as tab, a line a time across with its count; on a phone, two lines a time across.
- Phones: held upright the neck is a window on the hand, and goes once the run is over. On its side the stage has the tab and the map alone.

Mine, so open to change:

- Every spider walk gets the stage, in place as well as up the neck. The boards draw only the walk up the neck.
- The scale's stage keeps the neck alone. Whether a scale gets a tab was never asked.
- The desktop board's other way, the tab alone with no neck, is not built.
- History's rows keep their tick strips.
- Between runs the tab moves by hand and the map is a slider. The boards show the map as the way round only after a run.
- Preview moves the tab with nothing coloured, and leaves it where it ended.
- Where the tab stops: the first wrong or unheard note, else the first early or late one, else the first note.
- A stopped run shows as over on the stage, its unplayed notes as not heard. This run writes only a run played to the end.
- This run gives every line as many columns as the longest, so groups line up. The board sized each line to its own notes.
- The Legend's tick and count items, the map's "down" and "back" in place, and hiding the line over the neck on a phone 600 px tall or less.

**Why:** from fret 1 the walk up the neck is 216 notes, and the whole run on the neck was a field of dim squares. The board names what the tab costs: a second thing to look at, and a place on the neck no longer shows how it went over the whole run while it's played.

**How to apply:**

- `spiderRun` (`src/today/exercises.ts`) is the one model: each time across, its groups, its notes. `spiderWalk` and the neck's notes come from it, and the neck, the tab, the map and This run all read it. Don't add index sums to a component.
- History owns a global `.run-line` class (`src/trainer/history/history.css`). This run's classes are `run-tab-*` because the first draft used `.run-line` and came out centred and squeezed.
- `TabStrip` has a `seeking` flag. Without it, a smooth scroll the strip starts itself reports the notes it passes as the player's, and the note at the line drifts. That failed once in a full browser test run.
- A script that drives the Drills store from the page must import the URL Vite served, with its `?t=`. Without it the import is a second store.
- Accepted limits: the longest custom pattern name at 320 by 568 leaves the neck 36 px of scroll up and down before a run; at 320 the next time across's name is cut at the tab's right edge as it slides in.
- Not checked: a real guitar, a real phone, the light theme, browsers other than Chromium, a screen reader, and how smoothly the tab moves during a run. That it doesn't slow a run is inferred from its moving by transform alone.
- See [[spider-walk-options]] for the walk itself and [[legend-top-right]] for the Legend's place.
