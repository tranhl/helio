---
name: memory-in-repo
description: Project memory is tracked in git at .claude/memory and is kept current with every change, as the project's institutional knowledge
metadata:
  type: feedback
---

This project's memory lives in the repository, in `.claude/memory/`, and is tracked in git. Claude's own memory folder for the project (under `~/.claude/projects/`) is a link to it, so memory written the usual way lands in the repo. Set up on 2026-12-11 at the user's request.

**Why:** the user wants memory kept as institutional knowledge: versioned, reviewable, and travelling with the code, not in one machine's home folder.

**How to apply:**

- **With every change**, before calling it done, ask what a later session could not learn from the code, the docs or `git log`: a decision and its reason, a rule the user set, a trap, a fact about the environment. Write that memory, or correct the one that covers it, as part of the same change. When a commit is asked for, the memory goes in with the change it belongs to.
- **A change to memory alone**, made at the user's request, is committed on its own, locally, with explicit paths. That is my reading of "tracked", not the user's words. A push still waits for them (see [[commit-rules]]).
- **Correct before adding.** A change that makes a memory wrong means that memory is fixed or deleted in the same change. Check any memory that names a file, flag, command or figure the change touched.
- **One fact per file**, indexed in `MEMORY.md`, linked to related ones with `[[name]]`.
- **Not a changelog.** Leave out what the code, the docs or the history already say, and finished work.
- **The repository is public.** Nothing personal or secret: no names, email addresses, employer, home paths or tokens. No `user`-type memories here. If something about the person seems worth keeping, ask them first.
- **On a new machine or a fresh clone** the files are in the repo but Claude still reads memory from its own project folder. Move anything in that folder's `memory` into `.claude/memory/`, then make `memory` a link to `.claude/memory/`. `CLAUDE.md` loads the index either way.
