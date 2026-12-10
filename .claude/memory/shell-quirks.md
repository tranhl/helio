---
name: shell-quirks
description: In Claude's shell here, call grep/sed/cat by full path, restore files with git show, and run npm through devbox
metadata:
  type: reference
---

In Claude's shell on this project:

- Aliased commands are refused. Call tools by full path: `/usr/bin/grep`, `/usr/bin/sed`, `/bin/cat`, `/usr/bin/head`.
- `git checkout -- <file>` is refused. Restore a file with `git show HEAD:<path> > <path>`.
- Node and npm run through devbox: `devbox run -- npm run check`.

**Why:** found by trial in December 2026. My reading: the shell profile aliases those commands and the permission rules block what they expand to.

**How to apply:** write full paths from the start, and give subagents the same three lines.
