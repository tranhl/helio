---
name: stepper-number-input
description: The Stepper is a number field first, typed or stepped, one box in every place, with its words and unit inside; the user's calls from 2026-12-21, the details that are mine, and the setters that stopped snapping to a step
metadata:
  type: project
---

The library's Stepper (`src/ui/stepper/`) is a number field with a minus and a plus, drawn as one box wherever it's used. The user asked on 2026-12-21: "Standardize all stepper components to display the unit inside of the control, and make the control editable by keyboard input unless disabled via props." Until then it was two buttons round whatever the view put between them: an `<output>` in eleven places, and in Settings' Timing a number box with *ms* outside it.

**The user's calls**, each asked before building ([[confirm-design-decisions]]):

- One box everywhere. Settings' Offset, the tuner's Reference and the two lessons' fret steppers had loose buttons; they took the look the option panels had.
- Words before the number stay (Fret 5, Index on fret 5, A4 = 440 Hz), and only the number is typed.
- A typed number is kept as typed, not moved to the buttons' nearest step. Their words: "If we need discrete values, then perhaps a different component or type of control is more suitable. The stepper should be number INPUT first and foremost."

**How to apply:** a value that must be one of a few gets another control (Segmented, Dropdown), not a stepper whose setter snaps. A setter behind a stepper keeps the number within its limits, to the places shown, and no more. `clampBpm` in settings.ts (a whole bpm) and both `clampTime`s (a tenth of a second) rounded to the step until this change, so Rhythm's saved `bpm` and the two saved times can now sit between steps: nothing may assume a multiple of 5 or of half a second. The buttons step from wherever the number stands.

**My calls**, details the request and the answers didn't settle:

- Enter keeps the number and leaves the box, so that Space starts a run again (the app's shortcuts ignore keys pressed in a field). Leaving the box any other way keeps it too. Escape puts the old number back, and a dialog the stepper is in stays open. Up and Down step it.
- A click picks the whole number, to type over.
- A unit in letters stands a space off the number (120 bpm) and a sign sits against it (3×): the component tells by the unit's first character.
- `editable={false}` makes the field read-only, still stepped by the buttons and the arrow keys. Nothing in the app uses it; the gallery shows it. `disabled` turns the whole control off, and the number stays at full strength, so the tempo reads during a run.
- The box keeps room for its longest number with its words (`--most`), so no view sets a width for it.
- A field whose least is under 0 (the timing offset) asks a phone for its full keyboard: the number pads have no minus.

**Traps.**

- The number is an `<input>`, and `id` goes on it. A test reads it with `toHaveValue('120')`, not `toHaveText('120 bpm')`; the words are in `aria-valuetext`. `e2e/stepper.spec.ts` holds the typing.
- Not tried on a phone or with a screen reader.
