---
name: servers-and-ports
description: Port 8765 is the user's preview and is never started or stopped from a shell; the tests use 8766; no source edits during an end-to-end run
metadata:
  type: feedback
---

Port 8765 is the dev server behind the user's preview (`helio` in `.claude/launch.json`). Never start or stop it from a shell. The end-to-end tests serve their own copy on 8766, and a second checkout sets `E2E_PORT`.

Don't edit source while an end-to-end run is under way. Stop the run first, or wait.

For a visual check, drive a browser of my own against 8765: a Playwright script with storage of its own, run with `devbox run -- node <script>.mjs`. Reading the user's preview tab is fine. Clicking around in it is not.

The preview reloads on every save, so the user sees work in progress, a subagent's included, and judges it as it stands. On 2026-12-15 they turned down a half-built motion they were never told was a trial. Keep a trial behind a switch that is off by default, or say first that the preview is about to change.

**Why:** learnt in December 2026. Runs broke twice when source was edited under them, because the tests' server reloads the page. The user is often in the middle of something in their preview tab.

**How to apply:** screenshots from my own script; `devbox run -- npm run ci` for the checks, with no edits until it ends.
