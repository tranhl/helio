---
name: commit-rules
description: When and how to commit and push here: only when asked, one commit per change, explicit paths, message from a file
metadata:
  type: feedback
---

Commit or push only when the user asks, and take each ask as covering that work only. One commit per change. Stage explicit paths, since the tree often holds files that must stay out (see [[never-commit-local-files]]). Write the message to a file and use `git commit -F <file>`.

A message has a subject in the imperative that says what changes for the player or the developer, a blank line, then a body that says why, with the measured figures where there are any. It ends with the Co-Authored-By trailer the session gives.

If a push fails because the SSH key or agent is locked, stop and ask the user to unlock it. Don't route around it with HTTPS, another remote or a token.

**Why:** the user's standing instructions through the sessions of 5 to 11 December 2026. They look at work in the running app before it is committed, and they read the log.

**How to apply:** finish and verify the work, then wait for "commit" or "push". When two changes share a file, split the hunks so each commit holds one change.
