---
name: prefer-shared-components
description: When UI markup or styling would repeat, make or reuse a shared component instead of copying it; the user's standing rule from 2026-12-16
metadata:
  type: feedback
---

When a piece of UI is about to be written a second time, make it a shared component, or use the one that exists, instead of copying the markup. The user said on 2026-12-16: "In future, if there is an opportunity to create a shared component, do that instead of duplicating code."

**Why:** that day the user asked for a component library after the app had grown hand-built copies. The −/+ stepper was written out 9 times, and switches, field labels, stats and cards were repeated class by class across views. They asked for it as housekeeping, and don't want the duplication to build up again.

**How to apply:**

- Before building UI in a view, look in the library ([[ui-component-library]]) for a component that does it. Use it, or extend it when the new use is a variant of the same thing.
- When markup would appear in a second place, extract it into the library in the same change, and move the first copy onto it.
- A single element with a class is a component too. I first read the rule as covering only repeated structure, leaving `<button class="btn primary">` as a class, and the user corrected it the same day: "I would create that button component even if it's a tag and a class, because more behaviour could be added to that button in the future in a reusable way." So a reused button, chip or badge is a component, and a view uses it rather than writing the tag and class.
- The same goes for styles: a rule copied into a second view's stylesheet belongs in the library's, as the `.parted` layout was moved into `trainer.css` for Chords and Drills.
