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
- On 2026-12-16 the user asked for the files over 500 lines to be split, and every one was, by responsibility, but two that do one thing. Leaving those two was Claude's call. `src/common/audio/echo.ts` (502 lines) is one class, the echo canceller, with its tuning and the delay helper it lines its shapes up with. `e2e/rhythm.spec.ts` (503) is the Rhythm view's tests, which share one set of helpers; the next test added there should split it by area, runs and building a pattern. `src/common/controls.css` (776) had been split by component into `src/ui/` earlier the same day, with the library ([[ui-component-library]]).
- A stylesheet split keeps its rules' order. Its files go in `src/styles.ts` where it was, in the order its rules were, and a `*-sizes.css` (its media queries for other sizes) after the parts it resizes, because its rules win by coming later. Built before and after, the CSS should be the same, byte for byte.
- See also [[prefer-shared-components]]: moving repeated markup into the library shortens the views too.
