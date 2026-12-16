---
name: component-folders
description: Every component has a folder of its own holding all its code, and a component that grows too large is broken into subcomponents in subfolders; the user's rule from 2026-12-16
metadata:
  type: feedback
---

Every component lives in a folder of its own, with the code that belongs to it: its stylesheet, types, state, logic and tests. The user asked on 2026-12-16: "adopt the component folder pattern, where we break down components by colocating code into folders. If a component itself is too large, we can break that down into subcomponents in their own subfolders until we reach a suitable level of encapsulation and complexity."

**Why:** it came as more of the housekeeping behind [[ui-component-library]] and [[file-size]]: the user wants code a person can find their way around. With everything about a component in one place, reading or changing it means opening one folder.

**How to apply** (the details are my reading of the rule; the user gave the pattern, not these):

- The folder is named for the component in kebab case, as the stylesheets and the lesson folders already were: `stepper/Stepper.svelte`, `stepper/stepper.css`, `stepper/stepper.types.ts`. A view's feature folder is its component's folder: `src/tuner/TunerView.svelte`.
- A component with one file still gets a folder, so there's one rule and the next file has a place.
- A subcomponent only one component draws goes in a subfolder of that component's folder. Once a second one draws it, it moves up to the nearest folder both share; used across features, to `src/ui/` (see [[prefer-shared-components]]).
- No `index.ts`: an import names the file it wants.
- A component is too large when it draws several parts a reader would look for separately, or holds state only one of its parts uses. Break it there, not at a line count. A part that only makes sense inside its parent, or that would need most of the parent's state passed to it, stays where it is.
- Stylesheets move with their component, and `src/styles.ts` still lists them in cascade order.
