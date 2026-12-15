---
name: side-cards-on-a-phone
description: On one column, a view's side cards come under the options they act with, not after History; Chords and Drills do it through .parted, Rhythm was not asked about
metadata:
  type: project
---

On a phone or a tablet a view is one column. The cards that sit beside the stage on a desktop come right under the run's options there, over the score and History.

The user's call for Chords, on 2026-12-15: "On mobile, the chord/barre chord selectors appear below history instead of below the centre option panel." Drills was already built that way on 2026-12-13.

**Why:** the side cards are what a run is set up with. Under History they are a long scroll from the options and the stage they change.

**How to apply:**

- A view that wants this splits its main column in two and takes `.layout.parted`, with `.main-head` and `.main-rest` (`src/trainer/trainer.css`). Chords and Drills both do. Don't write the rule again in a view's own stylesheet.
- Rhythm still puts its "Make it your own" card after History on one column. The user's ask was about Chords only. Don't change it unasked.
