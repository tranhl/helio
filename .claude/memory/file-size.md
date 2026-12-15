---
name: file-size
description: Keep files readable, about 300 to 500 lines at most; longer is fine only when the file does one thing; the user's rule from 2026-12-16
metadata:
  type: feedback
---

Write code that is easy for a person to read and find their way around. As a rule of thumb a file stays under 300 to 500 lines where it can. It may run longer when everything in it has one responsibility. The user said on 2026-12-16: "There are some files in this project that are 1k-2k lines of code, which is hard to navigate for humans. As a rule of thumb, try not to exceed 300-500 lines of code where possible. It's fine to exceed this limit as long as the code in the file is single-responsibility."

**Why:** the user reads the code and finds the long files hard to navigate.

**How to apply:**

- Before adding to a file, check its length. If the addition takes it past about 500 lines and the file does more than one thing, split it by responsibility in the same change.
- A new file is written to stay inside the limit: one component, one concern, one stylesheet per part of a view.
- Tests count too. A spec file is split by area the way the code is, not grown as one file per view.
- Files over 500 lines on 2026-12-16, as committed: `e2e/drills.spec.ts` 1932, `src/drills/drills.css` 1467, `src/today/exercises.test.ts` 709, `src/trainer/stage/stage.css` 701, `src/rhythm/rhythm.css` 657, `src/learn/scale/scale.css` 619, `src/today/today.css` 585, `src/learn/lessons/basics/basics.css` 546, `e2e/rhythm.spec.ts` 503, `src/common/audio/echo.ts` 502. Splitting them hadn't been asked for when this was written; don't split one in passing unless the change at hand already touches it. `src/common/controls.css` (776) was on the list too, and was split by component into `src/ui/` the same day, with the library ([[ui-component-library]]).
- See also [[prefer-shared-components]]: moving repeated markup into the library shortens the views too.
