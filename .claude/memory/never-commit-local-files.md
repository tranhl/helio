---
name: never-commit-local-files
description: devbox.json, devbox.lock, captures/ and .m4a recordings never go into git
metadata:
  type: feedback
---

Never commit `devbox.json` or `devbox.lock`, anything in `captures/` (see [[captures-folder]]), or any `.m4a` recording.

**Why:** the devbox files are the user's own toolchain, ignored by their global gitignore. The captures and recordings are their own audio. The user said so more than once in December 2026.

**How to apply:** stage explicit paths. Never `git add -A` or `git add .` at the root. Read `git status` before a commit (see [[commit-rules]]).
