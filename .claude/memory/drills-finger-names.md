---
name: drills-finger-names
description: The Drills stage names the finger for each fret under its neck, with a Fingers switch under Show in the centre card; what the user asked for and which parts were my calls
metadata:
  type: project
---

Under the Drills stage's neck, each fret has the name of the finger that plays it (`NeckFingers`, the row the box lessons' neck already had). **Show** in the centre card has a **Fingers** switch for it, on to start with (`picks.fingers` in `helio:drills:v1`).

**Why:** on 2026-12-17 the user read the 7 on C major box 1's first square as a finger: "the finger chart doesn't tell me which finger I should be using for each note... I don't even have 7 fingers!" The square's number is the note's place in the scale. Told so, they asked: "Is there any way we could indicate both?" Seeing the row in their preview, they added: "Make this a setting I can toggle as well in the centre panel."

**How to apply:**

- The user's: both shown at once, and a switch for it in the centre card.
- **My calls, open to change.** I made them without asking and listed them afterwards. The user had the work committed as built and asked to be consulted first in future ([[confirm-design-decisions]]):
  - The finger goes under the neck as a row of names, not into the square. A box has one finger a fret, so one row covers every string, and a square stays readable at 16 px.
  - A fret outside the hand's four says *reach*, as the lessons do. The square's title says which finger stretches.
  - The switch names the walk's fingers too, from the index finger's fret, moving with the hand up the neck. The user only asked about scales. The card is for both exercises, and a switch that did nothing for one of them would be worse.
  - One switch for both exercises, kept with the picks, usable during a run. It doesn't start the stage over, unlike every other pick: `showFingers` skips `#set` on purpose.
  - The scale's Legend line now says "The note's place in the scale: 1 is the root".
- The names are left out where the strings are already as close as they go: container queries in `stage-sizes.css`, 157 px on a phone held upright. They cost the neck 19 px (`--under` in `today/run-notes.css`), which the strings' height gives up first. Change the names' size and that figure moves.
- A phone on its side has no neck, so no names.
- This replaces "no finger names" in [[scales-in-drills]], which was the user's call on 2026-12-13.
