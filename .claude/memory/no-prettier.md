---
name: no-prettier
description: Never run prettier on this repo, not even through devbox; match the surrounding style by hand
metadata:
  type: feedback
---

Never run prettier on this repo, not even through devbox. Match the style of the surrounding code by hand.

**Why:** the user's instruction, December 2026. They gave no reason. My reading: the code isn't prettier-formatted, so a run rewrites files nobody meant to touch.

**How to apply:** no `prettier`, no formatter with `--write`, no format step in a script. Tell any subagent the same.
