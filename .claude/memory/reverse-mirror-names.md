---
name: reverse-mirror-names
description: The spider walk's Reverse plays each group backwards and Mirror flips the shape; they were the other way round until 2026-12-14, and saved patterns kept their names through the swap
metadata:
  type: project
---

On the spider walk's way back up, **Reverse** plays each group of four backwards (the same notes, the last first) and **Mirror** flips the shape (each note keeps its string, the fingers run backwards). `spiderWalk` in `src/today/exercises.ts` does both.

**Why:** from the pattern editor's first version until 2026-12-14 the two did each other's job. The user reported it that day: "The reverse and mirror settings are ironically reversed. They're each doing what the other says."

**How to apply:**

- Saved patterns kept their names through the swap, and nothing was migrated. That was my call, not the user's: a pick named Reverse stays Reverse and now does what it says. So a ladder or a history row made across strings before 2026-12-14 with one switch on was played with the other's notes. On one string, and on any shape that reads the same both ways, the two play the same and nothing changed.
- Don't "repair" old ladders or runs by swapping their `r` and `m`, unless the user asks for that.
- `e2e/drills-pattern.spec.ts` pins the meaning on the neck: reversed, the walk stays on the plain walk's squares; mirrored, it doesn't.
- From 2026-12-15 a reversed or mirrored walk also plays each end string both ways (see [[spider-walk-options]]), so it has more notes than a run of it saved before.
