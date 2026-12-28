# Helio

A web app for getting good at guitar. It listens through the microphone as you play and tells you what to fix: a wrong note, a string left out, a strum behind the beat.

**[Open Helio](https://tranhl.me/helio/)**. You need a guitar and a microphone, and a laptop's built-in mic will do. The sound is analysed in your browser and never leaves your device.

## What you can do

| View | What it's for |
| --- | --- |
| **Chords** | Drill changes between chords, open and barre. Play the chord on screen and the next one comes up. |
| **Rhythm** | Strum a chord progression to a metronome. Every strum is timed against the beat. |
| **Learn** | Lessons that listen as you go, on two paths: barre chords and the major scale. |
| **Today** | A plan for the day's practice, 10 to 30 minutes long, with a streak and a grid of the days you practised. |
| **Drills** | The spider walk and the scale boxes, each at a tempo that climbs as you play it clean. |
| **Tuner** | Get the guitar in tune first. |

Switch views from the menu at the top left. [The guide](docs/guide.md) covers every view, setting and keyboard shortcut.

## What it hears

- **Which chord you played.** 30 open chords and 144 barre chords, each matched against its exact voicing.
- **What was wrong with it.** A string that isn't sounding, a muted string ringing, or a stray note, named string by string.
- **When you strummed.** To about 5 ms, so a chord change is timed from the strum, and a strum is graded against the beat.
- **Fret buzz.** The line is learned from your own clean playing.
- **Distortion.** An electric through an overdriven amp is judged with the notes distortion adds left out.
- **Not its own sounds.** Through speakers, the metronome's click is taken out of what the microphone hears before anything is timed.

## Read more

| Page | What's in it |
| --- | --- |
| [Using Helio](docs/guide.md) | Each view, the settings, keyboard shortcuts, and where your data is kept |
| [How Helio hears what you play](docs/listening.md) | Chord detection, the string-by-string check, strums, distortion, buzz and the tuner |
| [How Helio keeps time](docs/timing.md) | Timing a strum, drawing in time with the sound, and taking the app's own sounds out of the audio |
| [What the tests check](docs/tests.md) | The unit and end-to-end tests, area by area |

## Run it

You need Node 22.

```bash
npm ci
npm run dev
```

Then open <http://localhost:8765>.

Browsers only allow the microphone on `localhost` or `https://`. Open the app through the server, not as a file.

## Develop

Install the browser that the end-to-end tests drive. You only do this once.

```bash
npx playwright install chromium
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Serves the app on <http://localhost:8765> and reloads on every change |
| `npm run check` | Type-checks the app and its unit tests with svelte-check, then the end-to-end tests, scripts and configs with `tsc`. Each keeps what it worked out (in `.svelte-check/` and `node_modules/.cache/`), so a second check is quicker |
| `npm test` | Runs the unit tests (Vitest) |
| `npm run test:watch` | Reruns the unit tests on every change |
| `npm run test:e2e` | Runs the end-to-end tests (Playwright, headless Chromium) |
| `npm run ci` | Runs all of the above and the build, and skips each one whose files haven't changed since it last passed ([Turborepo](https://turborepo.dev)) |
| `npm run replay -- <report> <capture>` | Replays a capture from `helioDiagnose()` through the echo canceller as the code has it now (see [Checking it yourself](docs/timing.md#checking-it-yourself)) |
| `npm run fuzz` | Plays the chord judge about 45,000 strums on random guitars and reports what it gets wrong. Not part of `npm run ci` (see [The fuzzer](docs/tests.md#the-fuzzer)) |
| `npm run build` | Builds the GitHub Pages site into `_site/` |
| `npm run preview` | Serves the built site on <http://localhost:8765> |

### How it's built

The app is written in [TypeScript](https://www.typescriptlang.org) and [Svelte](https://svelte.dev), and built with [Vite](https://vite.dev). The listening, judging and timing are plain TypeScript modules with no dependencies. They live in `src/common/audio/` and in the `.ts` modules of each feature's folder, so the unit tests run them directly.

### Environments and flags

The app runs in two environments, set in `src/common/env.ts`.

| Environment | What it is |
| --- | --- |
| **dev** | `npm run dev`. The end-to-end tests use it too. |
| **prod** | The site that `npm run build` makes and GitHub Pages serves. |

A feature still being tried out gets a flag in `env.ts` that lists the environments it's on in. The feature can then be pushed to `main` without reaching the published site. The flag hides the feature at run time. Its code is still in the built bundle, but is never reached.

| Flag | On in | What it is |
| --- | --- | --- |
| `audioDiagnostics` | dev | Logs audio problems to the console, and records what the page plays and how each of its sounds was heard back (`helioRecording()`, `helioUnderruns()`, `helioEchoes()`). `helioDiagnose()` downloads a report and a capture of the last 30 s the echo canceller was given, to replay offline. All of it is kept in memory and only ever downloaded: nothing is sent anywhere. |

### Tests

There are two kinds, and both play a synthesized guitar into the app's own listening code.

- **Unit tests** (`*.test.ts` beside the code each one tests) run the detectors on thousands of synthesized strums: every chord under twelve playing conditions, with and without mistakes.
- **End-to-end tests** (`e2e/*.spec.ts`) drive the real app in Chromium with a fake microphone.

[What the tests check](docs/tests.md) lists them area by area.

## Deploy

`.github/workflows/ci.yml` runs on every push and pull request.

1. **types**, **unit** and **e2e** run side by side, the unit tests in six parts and the end-to-end tests in twelve, each part on a machine of its own. The end-to-end tests are real-time, so `scripts/e2e-shard.ts` cuts them into parts of as many seconds each, by the times in `e2e/durations.json`. A type error or a failing test fails the build. Traces of failed end-to-end tests are kept as a build artifact for a week. Each job runs its step through Turborepo, as `npm run ci` does, and skips it if its files haven't changed since it last passed.
2. **deploy** runs on pushes to `main` only, once all of them pass. `npm run build` bundles the app into `_site/`, and the job publishes it to GitHub Pages.

Three things to know:

- In the repository's **Settings → Pages**, the source must be **GitHub Actions**.
- Pages serves over `https://`, so the microphone works there.
- Vite puts a hash of each file's contents in the script and stylesheet names. Pages lets browsers cache files for 10 minutes, but a visit just after a deploy never mixes new code with old.

## Layout

The code is grouped by feature. A folder inside another is a part of that feature: `src/trainer/stage/` is the Chords view's stage, and `src/learn/lessons/basics/` is lesson 0 of the barre chords path.

Every component has a folder of its own, named for it in kebab case, holding what belongs to it: `src/ui/stepper/` has `Stepper.svelte`, `stepper.css` and `stepper.types.ts`. A part only one component draws sits in a folder inside that component's, as the Chords History card's recent runs do (`src/trainer/history/recent-runs/`); a part several draw sits in the nearest folder they share, and a part every feature could use, knowing nothing of the app, in `src/ui/`. A view's folder is its feature's.

Each folder keeps together what its feature needs:

| File | What it holds |
| --- | --- |
| `.svelte` | The components that draw the feature |
| `.svelte.ts` | Its state: Svelte classes whose fields the components react to |
| `.ts` | Its logic, with no DOM or Svelte, so the unit tests run it directly |
| `.types.ts` | The types they share, beside the module that owns them |
| `.css` | Its stylesheet. `src/styles.ts` loads them all, in the order they cascade. |
| `.test.ts` | Its unit tests |

`src/ui/` is the component library: the buttons, controls, cards and figures every view is drawn with, and their stylesheets. A view uses them rather than building its own. `ui.html` shows each of them in every state, in both themes (`npm run dev`, then `/ui.html`). `src/common/` holds the rest of what every feature uses, the audio engine and the chord library among them. Features may use each other's parts: the tuner borrows Settings' device picker, and every feature reads the settings.

```
index.html                  app shell
ui.html                     the component gallery, built with the site and linked from nowhere in it
src/main.ts                 mounts the app
src/styles.ts               every stylesheet, in the order they cascade, for the app and the gallery
src/app/                    the shell around the views
  App.svelte                the views, keyboard shortcuts, the player leaving and coming back
  top-bar/                  the top bar: the view menu (view-menu/), and the theme, Tuner and Settings buttons
  navigation.svelte.ts      which view is showing, and the address
  frames.ts                 where each frame the microphone hears goes
  dialogs.svelte.ts         which dialogs are open
  export.svelte.ts          Export: everything the browser keeps, as one JSON file
src/ui/                     the component library, each component in a folder of its own (button/, start-button/, ...) with its stylesheet and types
  base.css, contrast.ts     colours in both themes, resets; .ends, .facts and .note, for the parts of a line
  type.css                  key caps, the kicker, the sub-head, words only a screen reader hears
  Button, StartButton, LinkButton   a button in its variants; a tool's Start and Stop; a quiet text link
  Field, Row                a control under its label, or beside it
  Segmented, Dropdown       a row of options, one picked; a button naming the value picked, and the list it opens
  Stepper, Switch, Toggle, Chip   a number typed or stepped; on or off; a toggle in a row; a chord or shape in or out of a run
  Card, SidePanel           a card, its head, the hero; a card beside the stage that folds to its head
  Stat, Badge, ProgressBar  a figure and what it counts; a word in a box; the bar along a tool's card
  TrendChart, RunsCard      a figure over recent runs, a column a run; a History card's frame, its Export and Clear
  Countdown, StartIcon      counting down, the same way in every tool
  Legend, TapTip            the Legend button and its popover kept on screen; a title's tip on a touch screen
  Icon, IconText, Check, Logo   the icons by name, in a line of text; the check mark; the logo
  confetti/                 a burst of confetti for something finished
  gallery/                  the gallery's page (ui.html): a section per kind of component
src/common/                 what every feature uses
  format.ts                 times, dates and percentages for display
  storage.ts                localStorage keys, and moving data saved under the old app names
  wake.ts                   keeps the screen awake while the page is visible, if Settings says to
  env.ts                    dev or prod, and the features flagged on in each
  chords/                   chord library (frets, fingers, notes), open and barre; SVG chord charts
    barre.ts                the E and A barre shapes in six qualities, and how their chords are named
  audio/                    the audio context, the microphone, and what it hears
    audio.svelte.ts         the audio context, and the one way every sound is played
    cues.ts                 sound cues (right, miss, countdown), as samples
    notes.ts                the plucked notes a lesson plays
    sync.ts                 the frame loop: drawing in time with what's heard
    echo.ts                 takes the app's own sounds out of what the microphone hears
    latency.ts              how late a run hears its player: the browser's figure and the timing offset, measured from the click or set in Settings
    capture.ts              dev only: keeps what the echo canceller is given and does, for helioDiagnose()
    replay.ts               gives a fresh echo canceller what a capture says the app's was given
    wav.ts                  WAV files of 32-bit floats, written and read
    mic.svelte.ts           the microphone: asking for it, letting it go while the player is away, level, gate
    listener.ts             microphone capture, per-frame analysis, strum onsets
    predict.ts              linear prediction: what a chord ringing on doesn't account for
    fft.ts                  FFT (radix-2, two stages a pass; real input at half size)
    chroma.ts               chroma extraction, chord templates, matching
    pitch.ts                single-note pitch detection (YIN)
    note-ear.ts             hears single notes, for the lessons that ask for one at a time
    response.ts             how quickly the live feedback follows the sound
    buzz.ts                 fret-buzz measure
    diagnostics.ts          dev only: logs audio problems, records what's played and heard back, helioDiagnose()
    testing/                for the tests: a synthesized guitar, strums under twelve playing conditions, a room the app's sounds come back through, and how loud a sound is
src/trainer/                Chords
  trainer.svelte.ts         a run, from Start to the saved result
  live.svelte.ts            what the microphone hears right now, against the chord on screen
  attempt.ts                listens for each chord, times the change
  buzz.ts                   the buzz threshold, learned from chords played right
  picker.ts                 picks the next chord: shuffled, in order, or the slowest most
  run-report.ts             how a run went, against the runs before it
  stage/                    the chord carousel, timer, live readout, and the ready and results panels, each in its folder
  setup/                    the chords to practise (chord-pool/, with their presets, and barre-pool/), their order, and the run options
  score/                    the score of the run in progress
  history/                  saved runs and each chord's record (localStorage), how slow each chord has been lately (lately.ts), the History card: its recent runs and how each chord is coming along
src/rhythm/                 Rhythm: the stage and its results (stage/), progression and pattern editing (build/), the run's controls and the key
  rhythm.ts                 patterns, progressions (presets and your own), strum timing and grading, bar-by-bar chord judging
  metronome.ts              the metronome and its click, a short woody tick, as samples
  rhythm.svelte.ts          a run in the Rhythm view
  history/                  saved Rhythm runs (localStorage), and the History card
src/tuner/                  Tuner
  tuner.ts                  readings: notes, cents, target string, tuned marks
  tuner.svelte.ts           the tuner's reading
src/learn/                  Learn
  learn.ts                  which lessons are done (localStorage)
  lessons.ts                every path and lesson, by id
  path/                     the two paths: a card per lesson, and the card of each lesson to start with
  lesson-back/, lesson-bar/ what every lesson has: the way back to the path, and the listening bar
  scale-neck/               the neck the major scale's lessons and path draw, and the Drills stage; the fingers' names under either (neck-fingers/)
  lessons/                  the barre chords path, and the fretboard lessons 1 and 3 draw
    basics/                 lesson 0: its three parts, the E shape at every fret, which fret it's heard at, its chart
    two-strings/            lesson 1: the drill, judging a note heard, when a note is solid, the fretboard
    two-shapes/             lesson 2: the eight shapes, which the sound fits, each string's part, the board
    find-it/                lesson 3: the run of chord names, the hints, when a chord is found, the best run
  scale/                    the major scale path: the keys, the five boxes, the neck
    basics/                 lesson 0: what a scale is, on one string
    hand/                   lesson 1: the scale under one hand, in three parts
    box/                    lessons 2 to 4: the boxes, played up and back down; the map of all five
    climb/                  lesson 5: one run up the neck through all five boxes
    any-key/                lesson 6: a key and a box, against the clock
src/settings/               Settings, and the settings every feature reads (defaults, loading, saving)
  microphone/               Settings' microphone, chord detection and buzz sections; the device, its level, what it hears
  saved-panel/              a side panel whose fold Settings keeps
  timing/                   the timing offset: a line on a bar, set by hand or by picking a note on every click
src/tone/                   how distorted the guitar sounds; the offer to switch tone, and the heavy-distortion warning
src/intro/                  the first-visit intro, its microphone and guitar steps in their folders
src/today/                  Today: the day's plan, the tempo ladder (shared with Drills), the exercises' notes, timing single notes against a click, the runner
  log/                      the practice log every feature adds to
  activity-grid/            the activity grid
src/drills/                 Drills: the spider walk and the scale boxes on their own, on Today's tempo ladders or at a tempo set
  stage/                    the stage: the run as tab (tab-strip/), its map (walk-map/), the neck (walk-neck/)
  tempo-ladder/             the tempo ladder under the stage
  spider-panel/, scale-panel/   a panel for each exercise
e2e/                        end-to-end tests (Playwright), fake microphone
scripts/replay-echo.ts      npm run replay: replays a capture from helioDiagnose() through the echo canceller
scripts/fuzz/               npm run fuzz: looks for what the chord judge gets wrong, on random guitars
scripts/e2e-shard.ts        which end-to-end tests each of CI's machines runs, by how long each takes
docs/                       the guide, and how the listening, timing and tests work
.github/                    CI: unit and end-to-end tests, then deploy to GitHub Pages
```
