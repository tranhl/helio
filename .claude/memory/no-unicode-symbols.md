---
name: no-unicode-symbols
description: The UI avoids unicode symbols where it can: marks, arrows, dots and pictographs are drawn as SVG icons or written as words
metadata:
  type: feedback
---

In the UI, avoid unicode symbols wherever possible. A check, a cross, an arrow, a bullet, a dot used as a separator, an emoji or any other glyph standing in for a mark is drawn as an SVG icon (`src/ui/icon/Icon.svelte` with `icons.ts`, or the heavy check `src/ui/check/Check.svelte`), or said in words.

**Why:** on 2026-12-05 the user asked for no unicode check mark, after seeing one in the intro. On 2026-12-11 they widened it: "no unicode in general if possible". Glyphs come out of the font at the font's weight and size, and look unlike the app's own drawn marks. The same week they had the interpunct taken out as a formatting device.

**How to apply:**

- A new mark gets an icon. Add the drawing to `icons.ts` and its name to `icons.types.ts`, and give a lone icon a label or words for screen readers.
- Change an existing glyph when that UI is touched, or when asked. No wholesale sweep unasked.
- My reading of "if possible", not the user's words: characters that are the text itself stay. That is the sharps and flats of note names (♯ ♭), typographic punctuation (en dash in a range, ellipsis, curved quotes), signs inside a figure (− × ± ≈ ¢), and the rest dots of a strum pattern written out (D·DU·UDU), which are notation. If the user reads it more widely, correct this list.
