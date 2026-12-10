---
name: no-uppercase-chord-names
description: Text that holds a chord name is never set in uppercase: Em must not render as EM
metadata:
  type: feedback
---

Never set text that holds a chord name in uppercase. `Em` must not become `EM`, nor `F#m` `F#M`: the case is part of the name.

**Why:** the user's rule, December 2026. Much of the app's small text is uppercase by CSS, so a chord name put in such an element silently reads as another chord.

**How to apply:** before a chord, a progression or a key goes in an element, check its `text-transform`. `.kicker`, `.field-label` and `.badge` are uppercase. Check any other.
