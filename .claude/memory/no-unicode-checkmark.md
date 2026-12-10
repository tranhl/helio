---
name: no-unicode-checkmark
description: UI never uses the unicode ✓; use the shared Check.svelte icon from the barre chord lessons
metadata:
  node_type: memory
  type: feedback
  originSessionId: a5dfb13b-6cd5-4e2c-9977-c2671d496066
  modified: 2026-12-05T11:37:11.922Z
---

In new or changed UI, never write the unicode check (✓). Use the heavy check icon `src/common/Check.svelte` (moved there from `src/learn/` on 2026-12-05; styled by `.check` in `src/common/base.css`).

**Why:** the user asked for this for all future UI after seeing "✓ The microphone is on." in the intro; the lessons' icon is the house style.

**How to apply:** `<Check />` inline before the text, in a flex row with a small gap. Existing ✓ elsewhere was not swapped wholesale; change one only when touching that UI or when asked.
