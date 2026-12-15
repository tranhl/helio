---
name: spider-walk-options
description: The spider walk's end string, Reverse and Mirror outside Advanced, and the walk up the neck (a fret higher each time it turns), 2026-12-15; which calls were the user's and which mine, what saved data depends on, and what was left out
metadata:
  type: project
---

Three changes to the spider walk in Drills, from 2026-12-15, after the user tried it with another player the day before.

The user's calls, on 2026-12-15:

- Where Reverse or Mirror is on, the way back starts on the end string, not the one after it.
- Reverse and Mirror sit outside Advanced, "as it can be useful for the basic 1 2 3 4 order".
- Walking the neck still goes down and up across the strings. At each end the hand moves a fret up: "once we've reached the bottom, we move our pinky (and therefore entire hand) one fret up on the way up. And then once we reach the top, we do that again." Their example: 5-6-7-8, then 9-8-7-6, then 7-8-9-10.
- Repeats are left out: "Let's leave the repeats for now."

The crawl along one string was a misreading. Earlier that day the user had picked it from two readings I offered, I built it, and they corrected it the same day ("there's been a mixup"). It was never committed. Don't bring it back unless the user asks for it.

Mine, so open to change:

- The end string is played both ways by rule, with no control: wherever the way back plays a group otherwise, the group at each end is played as it arrives and again as it leaves.
- Basic shows Reverse alone. On one string Mirror plays what Reverse does.
- Up the neck, the walk ends once the pinky has been on fret 12, and doesn't come back down. It starts on fret 8 at most. The start fret is what sets its length: 120 notes from fret 5, 216 from fret 1.
- Up the neck, Reverse and Mirror work as they do in place. The user's example (9-8-7-6 on the way back) is the walk up the neck with Reverse on; with it off the way back is 6-7-8-9.
- The Walk control and its words, "In place" and "Up the neck".
- Where the neck is wider than its room it scrolls sideways inside the stage and follows the hand.
- The whole run is drawn on the neck at once, piled two deep. From fret 1 that fills the neck with dim squares; the group being played and the next stay bright. Later the same day the run was also written as tab under the neck (see [[drills-tab-strip]]). For a few hours the neck held two groups only, and the user asked for the rest back.

**Why:** the other player expected the standard exercises: back from string 1 when reversed, and the walk that moves up a fret at each turn.

**How to apply:**

- A reversed or mirrored walk has more notes than a run of it saved before 2026-12-15 (48 against 44 on one string): old runs still draw, and ladders kept their tempo. Nothing was migrated.
- Saved data: the walk up the neck is `SpiderPattern.upTheNeck`, written as a `u` at the end of the pattern's code, after `r` and `m` (`1234ru`). The order r, m, u must not change: saved picks, ladders and runs depend on it. A code with no `u` is the walk in place, so everything saved before reads as it did.
- Codes ending `c` and a digit were the crawl's. They were never committed, and they read as nothing on purpose, for a browser that saved one on 2026-12-15.
- On the stage's line "up the neck" is a fact of its own, apart from the fret. As one phrase it ran under the Legend at 320 px.
- The diagonal up the neck, each string ringing on, in sixteenths at 120 bpm, misses 9 of 60 notes in the timing test, and the allowance is 9: no headroom. The playing is synthesized and the same every run. It is the limit the diagonal in place already has, not a new fault.
- `isSimple` means Basic can show the pattern, whatever Reverse is. Today's walk is `isTodays`. Don't use `isSimple` to mean Today's.
- Repeats are not built. Round 5 on the design canvas has five directions for drawing a long run with them; Round 6, the tab strip, is the one that was built ([[drills-tab-strip]]). "One round at a time" was my pick; the user passed the question over, so don't ask it again unless they bring repeats back.
- Not fixed: on 2026-12-14 the user saw a note flagged wrong before they had picked it, and suspected the string before it still ringing. The next day they couldn't reproduce it and set it aside. Nothing was changed for it. Don't treat it as fixed, and don't start on it unasked.
