---
name: ui-component-library
description: The component library in src/ui, the gallery at ui.html that shows it, the stylesheet order both load, and what stays a class
metadata:
  type: project
---

The UI every view is drawn with lives in `src/ui/`: each component in a folder of its own with its `.types.ts` and its stylesheet ([[component-folders]]); what no one component owns stays at its root. `src/common/` keeps the shared code that draws nothing (the countdown's logic, the theme, the audio engine). Built on 2026-12-16 at the user's request, as housekeeping: the views had grown hand-built copies of the same buttons, steppers, switches, stats and cards. A view uses the library rather than building its own; the rule and its reasons are in [[prefer-shared-components]].

**The gallery.** `ui.html`, at the site's root, shows every component in its states, the colours as swatches (read from `base.css`, with the contrast pairs from `contrast.ts`) and the type, with a theme switch, both themes side by side, and a phone's width (the gallery again in frames, `?frame&theme=`). It is built with the site (`build.rolldownOptions.input` in `vite.config.ts`) and linked from nowhere in the app. Its sections are folders of their own in `src/ui/gallery/`. `e2e/ui.spec.ts` fails when a `.svelte` in `src/ui/` or its folders, the gallery's own left out, has no example: an example names its components in `data-component`. A new component gets its example in the same change.

**One list of stylesheets.** `src/styles.ts` imports every stylesheet in cascade order, and both pages load it. With each page importing its own list, the build puts the stylesheets both share into a file of their own, loaded first: every library rule would then come before every view rule, unlike the dev server, and equal-specificity rules would swap winners on the live site. A component's stylesheet sits in the list just before the file its rules were taken from, so each rule keeps its place; moving a rule earlier can change which of two equal rules wins.

**An option in a view is a control.** Its label goes over it (`Field`), and a stepper under a label is one box, as the run options' are: `.control .stepper` draws it, wherever the Field sits. `Row`, the label beside, is for Settings and the tuner. The user asked for this panel by panel: Key and Index finger on in Drills, then on 2026-12-16 the barre chords' From fret and To fret ("Make this a control"), which were Rows with loose buttons. Setting the two frets side by side was my call; `.control-pair` in controls.css does it, as for Drills' Key and Pattern.

**What stays a class (my call; the user asked me to choose).** The text classes `.ends`, `.facts`, `.note`, `.hint`, `.error` (base.css, cards.css) and `.kicker`, `.sub-head`, `.sr-only`, `kbd` (type.css) style words on whatever element the place needs and carry no behaviour, so they stay classes. Layout containers (`.chips`, `.toggles`, `.control-pair`, a `.controls` card's grid) stay classes too.

**Traps.**

- `bind:this` on a component gives the component, not its element: Button and Card take `bind:element`. A variable bound that way must be `$state`, or Svelte warns `non_reactive_update`.
- A hero card is `<Card hero>`, drawn by `.card.hero`; the views' main cards no longer list themselves in cards.css.
- The stepper's minus and plus are icons (12 px boxes, a 9 px mark, the size the font drew its plus). They had been the font's glyphs, the minus narrower than the plus; the Timing offset's stepper drew them at 13 px and now shares the 9.
- TrendChart and RunsCard came from the History cards. RunsCard, a History card's frame, takes Export and Clear as callbacks, so it imports no app state; the Drills card keeps its own frame, its Legend outside the actions.
- FoldChevron is a fold's chevron, SidePanel's and Drills' This run's: it turns by `details[open] > summary`, so it goes in a details' summary, and a place sizes it with a rule of its own. Dropdown and the view menu draw the same path but turn it over on `aria-expanded`, in their own rules; they weren't moved onto it.
- SidePanel only binds `open`; it knows nothing of Settings. The app's four panels use `settings/saved-panel/SavedPanel.svelte`, which keeps each fold in Settings (`collapsed`). Library components don't import app state, so the gallery can show them without writing the player's settings.
