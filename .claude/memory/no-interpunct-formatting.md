---
name: no-interpunct-formatting
description: The interpunct is not a formatting device in the UI; parts of a line are set apart with .ends, .facts and .note
metadata:
  type: feedback
---

Don't join parts of a line with an interpunct (`·`) in the UI. Parts are told apart by space, weight and alignment, with three shared classes in `src/ui/base.css`:

- `.ends`: a label or heading at the line's start, and what goes with it at the far end.
- `.facts`: a strip of facts, each kept whole, with a set gap. A figure in a fact is a `<b>`; its unit stays quiet.
- `.note`: the quieter part, such as a label's note or a verdict's time.

A list of past runs is a table with headings, not a run-on line. Text that can't be laid out (a tooltip, an aria-label) uses commas or a colon.

**Why:** on 2026-12-11 the user said the dot had become "a crutch for displaying information" and asked for something more elegant. A label, a figure and a remark all looked the same. They approved a board of six cases, and all 51 uses were moved over. See also [[no-unicode-symbols]].

**How to apply:**

- New UI with several things on one line starts from those classes. Text built in `.ts` for such a line is returned as parts (`HeardLine`, `VerdictLine`, `RunSetup`), not as one string.
- Every fact in a `.facts` strip needs something that marks where it starts, or the strip reads as one run-on line: a figure in the text's colour (`<b>`), or a mark before the word (Drills' stage line gives a shape its small grid and a way back its switch's icon). Two quiet words with nothing to weight don't go side by side: they go at separate ends or corners (a ladder's row has the fret at the left and the note value at the right, under the tempo). On 2026-12-11 the user circled both places as hard to tell apart, with "nothing separating it". In a monospace face a 16 px gap is only two spaces wide, so the gap alone doesn't do it.
- A lesson kicker with facts is held to the intro text's width (`.kicker.ends` in `src/ui/type.css`), so the facts end where the text below does, not at the page's edge.
- Chords' runs table is laid out as blocks at 600 px and under (`history.css`). It keeps its table roles there: tested in Chromium (`e2e/trainer.spec.ts`), and Safari keeps them from version 17, by Adrian Roselli's notes (read 2026-12-11, not tested here: Playwright's WebKit isn't installed). So it needs no explicit ARIA roles. A row that holds only the drawn strip is `aria-hidden`.
- The one dot that stays is a strum pattern's rest (`D·DU·UDU` in `src/rhythm/rhythm.ts`): it is notation.
- Mind [[no-uppercase-chord-names]] when a fact holds a chord: `.kicker` and `.field-label` are uppercase.
