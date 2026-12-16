---
name: legend-top-right
description: The Drills stage's Legend stays at its top right at every width; the line beside it wraps, the Legend doesn't move
metadata:
  type: feedback
---

**Legend** on the Drills stage sits at the stage's top right, at every width and whatever is beside it. A line that grows too long wraps beside it, or sends its other parts under itself. The Legend doesn't go under the line to make room.

**Why:** on 2026-12-11 a redesign of the Drills stage's line put the Legend under a long line, at the right. The user's next message was that the legend for the Drills page "isn't sitting in the top right anymore", and to fix that. They spoke of that one Legend. Reading it as a rule for every card is Claude's: `key.css` describes a Legend as "at the top right of a card's head".

**How to apply:**

- On the Drills stage the line and the Legend are two columns of a grid (`.drills-top` in `src/drills/stage/stage.css`, and at other sizes in `stage-sizes.css` beside it), and the line's first row is centred on the Legend. `e2e/drills-stage.spec.ts` checks the Legend's place beside a long line, the plain walk's and on a small phone.
- Drills' History card follows the same reading: its Legend is a sibling of `.card-actions`, not inside it, so it stays on the heading's line on a phone while **Export** and **Clear** wrap under it.
- Chords' and Rhythm's History cards keep their Legend inside `.card-actions`, beside **Export**. At 390 px and under, that whole row wraps under the heading (measured 2026-12-11). This was left as it is: the user hasn't said whether those two should match.

See also [[no-interpunct-formatting]] for the line itself.
