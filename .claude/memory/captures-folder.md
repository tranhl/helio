---
name: captures-folder
description: Where the user puts helioDiagnose() captures so Claude can read them
metadata:
  node_type: memory
  type: reference
  originSessionId: a5dfb13b-6cd5-4e2c-9977-c2671d496066
  modified: 2026-12-08T06:55:16.211Z
---

Diagnostic captures from `helioDiagnose()` (a `helio-diagnosis-*.json` and a `helio-capture-*.wav`) go in the repo's `captures/` folder. It is ignored locally through `.git/info/exclude` and must never be committed.

**Why:** macOS denies this app access to `~/Downloads` (read fails with EPERM even outside the sandbox), so files attached from there can't be read. On 2026-12-08 the user copied them into `captures/` instead.

**How to apply:** when the user attaches a capture from Downloads, ask them to copy it into `captures/` rather than requesting access to the whole Downloads folder. Analyse with `devbox run -- node <script>.ts` (no numpy on this machine) or `devbox run -- npm run replay -- <json> <wav>`.
