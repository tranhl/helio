---
name: component-folders
description: Every component has a folder of its own holding all its code, and a component that grows too large is broken into subcomponents in subfolders; the user's rule from 2026-12-16
metadata:
  type: feedback
---

Every component lives in a folder of its own, with the code that belongs to it: its stylesheet, types, state, logic and tests. The user asked on 2026-12-16: "adopt the component folder pattern, where we break down components by colocating code into folders. If a component itself is too large, we can break that down into subcomponents in their own subfolders until we reach a suitable level of encapsulation and complexity."

**Why:** it came as more of the housekeeping behind [[ui-component-library]] and [[file-size]]: the user wants code a person can find their way around. With everything about a component in one place, reading or changing it means opening one folder.

**How to apply** (the details are my reading of the rule; the user gave the pattern, not these):

- The folder is named for the component in kebab case, as the stylesheets and the lesson folders already were: `stepper/Stepper.svelte`, `stepper/stepper.css`, `stepper/stepper.types.ts`. A view's feature folder is its component's folder: `src/tuner/TunerView.svelte`.
- A component with one file still gets a folder, so there's one rule and the next file has a place.
- A subcomponent only one component draws goes in a subfolder of that component's folder. Once a second one draws it, it moves up to the nearest folder both share; used across features, to `src/ui/` (see [[prefer-shared-components]]).
- No `index.ts`: an import names the file it wants.
- A component is too large when it draws several parts a reader would look for separately, or holds state only one of its parts uses. Break it there, not at a line count. A part that only makes sense inside its parent, or that would need most of the parent's state passed to it, stays where it is.
- Stylesheets move with their component, and `src/styles.ts` still lists them in cascade order.

**How it was carried out, on 2026-12-16** (my calls, not the user's; change them if they ask):

- A folder's name drops a leading word its parent already says: `rhythm/build/RhythmBuild.svelte`, `today/banner/TodayBanner.svelte`, `learn/path/tabs/PathTabs.svelte`. A folder that already held one component kept its name (`trainer/history/`, `settings/timing/`, each lesson's). No file was renamed.
- A feature's own dialogs and views stay at its folder: `intro/IntroDialog.svelte`, `settings/SettingsDialog.svelte`, `tone/ToneAlert.svelte`. Groups stay plain folders: `trainer/stage/`, `trainer/setup/`, `settings/microphone/`, `learn/lessons/`, `learn/path/`.
- A part several components draw, that knows the app's state, stays in its feature at the nearest folder they share: `learn/scale-neck/` (the scale lessons, the path, and Drills' WalkNeck), `learn/lesson-bar/`, `learn/lesson-back/`, `learn/path/start-card/`, `learn/lessons/fretboard/`, `drills/pass-name/`, `drills/shape-mark/`. A part that knows nothing of the app went to `src/ui/`: TrendChart (all three History cards) and RunsCard (the Chords and Rhythm History cards' frame).
- WalkNeck went from Today to `drills/stage/walk-neck/`: only the Drills stage draws it. Its rules stay in `today/run-notes.css`, mixed with the note strip's.
- `src/ui/`'s root keeps what no one component owns: `base.css`, `type.css`, `controls.css` (Field, Row, Toggle and the control layouts), `range.css`, `contrast.ts`.
- Stylesheets were split only into runs of lines in their order, each imported where the old file was, so the built CSS stayed the same byte for byte. One exception, checked to change nothing: the trend chart's rules now come before the History cards', and the chord chips' after the runs table's sizes; no element matches rules from both. A stylesheet whose parts' rules are interleaved, or whose size rules for every part come at its end, stays whole: `settings.css`, `microphone.css`, `intro.css`, `path.css`, `scale.css`, `two-strings.css`, `today.css`, `run-notes.css`, `stage-bottom.css`, `chord-pool.css`, the `*-sizes.css` files.
- Broken down: DrillsView (DrillsStage, TempoLadder), the Chords History card (RecentRuns, ChordProgress), DrillHistory (RecentRuns), lesson 0 (NutPart, SlidePart, RootPart), the scale's lesson 1 (TwinsPart, BuildPart, MovePart), the box lessons (FingeringPart, RunPart), TopBar (ViewMenu), IntroDialog (MicStep, GuitarStep), SettingsDialog (MicSection, DetectSection), ScalePath (YourNeck). Shared: LessonBack (all nine lessons), StartCard (both paths), RunsCard.
- Left whole though long, each doing one thing: App (the page's wiring), Carousel and Dropdown (mostly script for one job), FindItLesson, TwoStringsLesson and AnyKeyLesson (one timed drill each), ScaleBasicsLesson (mostly prose), TunerView, ActivityGrid, SpiderPanel, PatternPanel. TabStrip, WalkMap, RunTab and WalkNeck were left for after the Drills repeats change landed.
- Repeats left alone: the drill top bar of lessons 1 and 3 (ten lines, its data named and clocked differently in each), and DrillHistory's frame, whose Legend sits outside the actions by design ([[legend-top-right]]).

**Traps.**

- A part with no state of its own can still need its section left in the parent: lesson 0 tracks which part is on screen through each section's element, so the sections stay in BasicsLesson and the parts draw inside them; the intro focuses each step's heading the same way.
- A shared part that moves an id from a static attribute to a prop changes the attribute's place in the DOM (`#startHere`): harmless, but a DOM comparison shows it.
- `devbox run` runs in the repo's root: give scripts absolute paths.
