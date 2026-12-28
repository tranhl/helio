# What the tests check

There are two kinds of test. Neither needs a guitar: both play a synthesized one.

| Kind | Where | Runs | Command |
| --- | --- | --- | --- |
| [Unit tests](#unit-tests) | `*.test.ts`, beside the code each one tests | The listening, judging and timing modules, directly (Vitest) | `npm test` |
| [End-to-end tests](#end-to-end-tests) | `e2e/*.spec.ts` | The real app in Chromium, with a fake microphone (Playwright) | `npm run test:e2e` |

`npm run ci` runs everything: the type check, the unit tests and the build side by side, then the end-to-end tests on their own, because their audio is real-time. On a 14-core machine the unit tests take about 13 seconds and the end-to-end tests about a minute (measured on 2026-12-27 and 28).

Turborepo keeps each step's result in `.turbo/`, by the files that went into it (`turbo.json` lists them). A step whose files haven't changed since it last passed is skipped: an edit to a unit test doesn't rerun the end-to-end tests, and an edit to these docs reruns nothing. `npx turbo run test --force` runs a step again regardless.

While working, `npx vitest run --changed` runs only the unit test files that import a file changed since the last commit: a second or two for most changes, against about 13 for every test. It can't see a file a test reads from disk. Two tests read `src/ui/base.css` and `index.html` that way (`src/ui/contrast.test.ts`, `src/common/theme.test.ts`), so run those by name when either changes. The end-to-end tests have no such flag for a change to the app: Playwright's `--only-changed` sees only a change to a spec.

The end-to-end tests serve the app on port 8766. Set `E2E_PORT` to pick another, so that two checkouts can run them at once: `E2E_PORT=8767 npm run test:e2e`.

The end-to-end tests run side by side, one to a core. The audio is real-time, and two thirds of a test's time is a wait for something played to be heard. So a run takes the tests' own seconds, about 730, shared out among the workers: 62 s on 14, and quicker code doesn't shorten it. More workers than cores hardly do either (54 s on 21, 53 s on 28): the dev server answers 346 requests for each page load, and by then the tests wait for it.

A trace is recorded of a test's second try only (`trace: 'on-first-retry'` in `playwright.config.ts`). Recording one of every test, to keep a failure's, took half the processor time of a run (476 s against 243) and about 7 s of it. `--trace on` records every test.

With no trace recorded, a test's steps come a few milliseconds apart, and a key pressed that soon after a click can reach the app before it has caught up. The app drops a clicked button's focus a moment after the click, so that Space stays the run's, and follows a changed address a moment after it changes. So a test waits for what a player would see before it presses the key: `choose()` waits for the dropdown to lose its focus, and a test that clicks a button and then presses a key waits for the same (`not.toBeFocused()`).

When several tests fail their first try at the same instant, on blank pages, the machine's network changed under the browser: Chromium fails every request in flight (`net::ERR_NETWORK_CHANGED`), and a page being loaded comes up empty. They pass when tried again.

The browser opens no stream to the machine's sound output for them (`--disable-audio-output` in `playwright.config.ts`): it keeps a clock of its own for audio, as it does on GitHub's machines, which have no sound device. Nothing is heard while they run.

The type check keeps what it worked out between runs (`svelte-check --incremental` in `.svelte-check/`, `tsc --incremental` in `node_modules/.cache/`): about 2 seconds once warm, 8 from nothing, where with no cache it took 6 to 10.

On GitHub the end-to-end tests run one at a time, in twelve parts, each on a machine of its own. A part takes as long as its tests' own seconds, and Playwright's `--shard` cuts the list by count in the files' order, heavy files first: of six parts the first had 247 s of tests and the quickest 75, and the run waited for the first. `scripts/e2e-shard.ts` cuts them by time instead: each test goes to the part with the least in it so far, the longest first, by the seconds in `e2e/durations.json` (about 61 s a part). A test is in exactly one part whatever those times say, and one with no time kept counts as a middling one. `node scripts/e2e-shard.ts --update run.json` brings the times up to date from a JSON report of a whole run. A test that fails is tried once more, and the run reports it as flaky if it then passes. To run them one at a time with nothing forgiven: `npm run test:e2e -- --workers=1 --retries=0`.

## Unit tests

The detectors are tested on synthesized strums from `src/common/audio/testing/`: a synthesized guitar, strums under twelve playing conditions, and a room the app's sounds come back through.

The twelve conditions include out of tune, a thin laptop mic, a noisy room, a chord ringing out, a slow strum, and an electric through a clean or crunchy amp.

**How the guitar is played.** A string is its harmonics added up, each a sine dying away. `Ringing` in `ringing.ts` makes one as a two-pole resonator left to ring: a sample is the one before it times one number, less the one before that times another. This is an oscillator's direct form ([Smith, "Digital Sinusoid Generators"](https://ccrma.stanford.edu/~jos/pasp/Digital_Sinusoid_Generators.html)) with its poles inside the circle, so the sine dies away. In fixed point it places low notes poorly, and in floating point it doesn't ([Lyons, "Coupled-Form 2nd-Order IIR Resonators"](https://www.dsprelated.com/showarticle/183.php)): in 64 bits it strays from the exact sine by 214 dB under the note's peak at most, over a four-second note. A sample waits only for the two before it, so six sines are stepped in one loop, which takes little longer than stepping one. They're summed in 64 bits and rounded to a float once, which lands nearer the exact sum than rounding after each sine. A sine is dropped once it's 180 dB under full scale, as modal synthesis stops mixing a mode that has died away ([Raghuvanshi and Lin, 2006](https://www.microsoft.com/en-us/research/publication/interactive-sound-synthesis-large-scale-environments/), who dropped them 90 dB under and found it hard to hear).

`strum()` keeps what it makes, up to 64 MB of strums and as much of strings in each test file. A strum's samples don't depend on how many are asked for, so the same strum asked for again is cut from the one kept, and a longer one is mixed again from strings played on from where they stopped. A string's sound before its buzz and pick is kept because the tests play the same strings in many strums: a chord with a string muted, buzzing, or under a louder hand or an amp is the same strings again. One kind of strum is kept at its own length only, one with a string that buzzes under a pick: the pick's noise is drawn after the buzz's, which is drawn all the way along. `synth.test.ts` holds what's handed out to what a synth with nothing kept makes.

Working out a sine and an exponential for every sample took 65% of the unit tests' time at first. Over the unit tests `strum()` now takes 9 seconds of the processor where it took 42 before the store and this resonator, and the tests took about 35 seconds where they took 85 at first. The synth was then 3% of their time, and the rest the app's own listening: 77% of it the FFT. A quicker FFT (see [The FFT](#the-fft)) and two short cuts in how the timing tests hear a run (see [Note timing](#note-timing)) took the tests to about 13 seconds on 2026-12-27, on a third of the processor time (311 s to 115 s). What's left is spread thin: the echo canceller 16%, placing an onset 15%, a note's pitch 9%, the test guitar 8%. Against the synth before, a strum with no buzz differs in its samples' last digits, none by more than 113 dB under the strum's peak. A string that buzzes rattles differently: the rattle's noise is drawn only where the string touches the fret, a last digit moves a touch, and the noise from there on is other random numbers of the same kind.

The guitar picked at random keeps the way `strum()` played before: `dampedSines()` in `damped-sines.ts` makes a sine as a pointer that a single complex multiply turns and shrinks each sample, four sines to a loop. This is an oscillator's coupled form, or 2D rotation (Smith, above), with a damping factor as two-pole resonators have ([Mathews and Smith, 2003](https://ccrma.stanford.edu/~jos/smac03maxjos/Modified_Coupled_Form_Resonator.html)). It plays as it did, sample for sample, so the fuzzer's figures and the points the string check learned from it stand.

### The FFT

`src/common/audio/fft.test.ts` holds the transform every spectrum comes from. It does two stages of the radix-2 transform in each pass over its arrays, and takes a spectrum of real samples through a transform of half the size (see the comment in `fft.ts` for the sources).

- At every size from 1 to 512, an odd number of stages and an even one, the FFT is the transform worked out by its definition, a sum over every sample for every bin. A size that is no power of two is refused.
- Swapping the real and imaginary parts on the way in and out gives the inverse, as the echo canceller uses it.
- The magnitudes of real values through the half-size transform are those of the whole transform.
- A spectrum reads a sine on a bin at its amplitude, half of it in each bin beside, and nothing three bins away. The samples are left as they were.

Against the transform before it (one stage a pass, real samples through a whole complex transform), a complex transform gives the same numbers to the bit. A spectrum's values differ in 23 of 51.7 million over a fortieth of the fuzzer's strums, each by one unit in a float's last place, and all 44,870 of the fuzzer's outcomes are the same. A 16384-sample spectrum takes 140 µs where it took 770.

### The chord library

- Every voicing, open and barre, matches its chord formula and the root its name says.
- The barre chords have the right names, spellings (B♭, G♯m), ids and barres.
- A selection on the Barre chords card picks the right chords.
- The shuffle never repeats a chord back to back, and covers every chord each round.

### Chord detection

Every detection test judges against all 174 templates, open and barre. The tests run at 48 kHz. A sample-rate test repeats the core checks at 44.1 kHz, which many devices record at.

All 30 open chords are strummed under the twelve conditions, over 2,500 strums in all.

- Each chord is recognised as itself and passes the string-by-string check.
- Wrong chords are rejected.
- Every chord with a string left out, an extra open string, or one string a fret off is rejected.
- On an acoustic, a chord played right is never told to mute a string from 0.6 s after the strum, though the body booms as the strum lands and the strings left out ring in sympathy. This runs under the ten conditions without an amp. A string whose own note is all the chord leaves to check is left out: [a boom there can't be told from the string](listening.md#what-the-sound-cant-tell).

All 144 barre chords are played clean, and sharp on a thin laptop mic, at Normal and Strict.

- Each one played right is accepted.
- The open chord of the same name, and the other shape's voicing, are rejected. The exceptions are [the pairs that make the same notes](listening.md#what-the-sound-cant-tell).

**A guitar picked at random** (`src/common/audio/testing/any-guitar.ts`) is the third kind of sound, after the synthesized guitar and its conditions. Its body, strings, pick, mic, room and tuning are all settings. The string check is tested on one whose body swallows the G string's note, as the fuzzer found real guitars to come near:

- A string whose own note is gone is still heard, by its harmonics. The same string left out or deadened is heard to be silent.
- Nothing is told of a string until the strike is over, and strums too close together to be heard one by one are still judged.
- A chord trainer's verdict comes inside Challenge mode's grace period, and the change is timed from the strum all the same.
- In Rhythm, a string left out is named at a tempo where half of each beat is over before the strings can be told.

[The fuzzer](#the-fuzzer) goes much wider, and isn't part of these tests.

The detection tests are split across several files (`src/common/audio/strings-*.test.ts`, with shared strums in `src/common/audio/testing/strums.ts`) so that Vitest can run them in parallel.

### Strums and chord changes

**Onsets.**

- Each strum is found once, soft strums over a ringing chord included.
- A chord ringing out in a noisy room sets none off.
- A note or a strum out of silence is placed within half a millisecond of where it begins, clean, with crunch and with high gain. Strums are tried with their strings 0, 4, 10 and 25 ms apart.
- A note over a string still ringing, and an up strum over a ringing chord, are placed within a millisecond of where they begin at the median, and not ahead of it.
- A strum over a ringing chord whose first string is half as loud as the two after it is placed within 2 ms of that first string, clean, with crunch and with high gain.

**Predicting** (`src/common/audio/predict.test.ts`).

- Six strings ringing on, two of them beating, are predicted to 30 dB under their own level, past where the predictor was fitted.
- A room's hiss is not predicted.
- A string struck a tenth as loud as those ringing leaves over 10 times the error, where the sound's energy doesn't rise.

**Attempts.**

- A chord change is timed from the strum.
- The previous chord ringing on never counts, even a Dm that sounds like D as the fingers lift.
- A chord already ringing has to be strummed again.
- A slow strum with a wrong top string is never accepted on its first, low strings.
- Time-outs report what was heard.

### Distortion

Every chord is run through a simulated overdriven amp.

- On a clean tone, distortion's own notes count as mistakes.
- On the distorted tone, every chord played right is accepted, and most mistakes are still caught.
- The distortion meter tells clean, distorted and heavy apart.
- The meter tells a wrong note from distortion, even a string a fret off on a note distortion would make.
- The meter never takes an acoustic's body booming as a strum lands, or an open string ringing along, for distortion.

### Buzz

Strums with simulated fret buzz run alongside clean ones and pick scrapes. Buzzing chords are flagged, and clean ones pass.

### The tuner

- Pure tones read to within half a cent.
- Every open string reads to within 1.5 cents: in tune or out, on a thin mic, in a noisy room, and just after the pluck.
- A pitch wavering ±8 cents wavers under ±2 on the needle, and a new string still takes over within 0.12 s.
- The smoothing and the tuned marks work.

### Scores, practice order and storage

- Timed-out Challenge chords count at the time limit in the averages.
- In Practice, the slower a chord has been lately, the more it comes up, even if it's always right. Chords played at one pace come up evenly, and none comes up twice in a row. One long pause doesn't make a chord slow, and a chord missed last time or never played counts as slow.
- Runs, chord cards and settings are saved and read back safely. That includes runs saved by older versions, and the barre chords picked. **Keep awake** is on for settings saved before it existed.
- The theme is dark for settings saved before it existed, and for anything but `light`.

### Rhythm

- A run is laid out right, and strums are paired with their slots and graded.
- Synthesized strums are timed to a median error under 2 ms, nine in ten within 5 ms and the worst within 25 ms. They cover down strums and up strums over a ringing chord: slow, soft, noisy, on a thin or quiet mic, and electric with crunch or high gain.
- A metronome click as loud as the pick's attack, heard back through the speakers, is taken out before it can be taken for a strum or for when one began. Left in, each strum just behind a click is timed to the click.
- Each bar's chord is judged on its own. A stray note in the last bar of G–D–Em–C flags that bar alone.
- A saved run gives the same figures the results showed: strums on the beat, clean bars and lean.
- Saved runs are read back safely, the newest 200 are kept, the totals cover the last 10 runs, and the export includes them, beside the Drills runs.

### Note timing

`src/today/timing.test.ts` plays the exercises, synthesized. The slow ones are cut into files of about half a minute, because Vitest runs files side by side and a file's tests one after the other. The spider walk across strings is in `timing.across.*` (each note ringing on), `timing.held.*` (the fingers kept down) and `timing.wrong.*` (a wrong note), a file for each way back up or fret out. The scale boxes are in `timing.scale.*`, a file for each pattern and one more for threes in triplets, and the walk up the neck in `timing.up-the-neck.test.ts`. In every test the click comes back through a simulated room and is taken out first, as in the app.

| What's played | How | What must hold |
| --- | --- | --- |
| The spider walk | 60 to 120 bpm, in quarters, eighths and sixteenths. With fingers lifting, with each string ringing on into the next, and through a laptop mic. | Every note but at most one is heard right, within 3 ms of when it was played |
| All five scale boxes, in all four patterns | 60 and 100 bpm in eighths, the same way. In threes, in triplets too. | The same, with up to two notes missed when each string rings on, and three in triplets at 100 bpm (five notes a second: boxes 4 and 5 miss three of 84 and 90, none of them the top note played twice) |
| The spider walk across strings: Two strings, Skip a string and Diagonal, each plain, reversed, mirrored and both | 60 to 120 bpm, in eighths and sixteenths. With each note ringing on for 0.3 s, and with the fingers kept down, each note ringing till its string is picked again. | Timed within 3 ms. Each time the run goes down and back, in eighths at most one note, in sixteenths at most three, not heard right. Each time down and back, at most one note heard that wasn't played, two with the fingers kept down. |
| The spider walk up the neck from fret 5, till the pinky is on the 12th: on one string and on the diagonal, both reversed | 60 and 120 bpm, in eighths and sixteenths. With fingers lifting, with each string ringing on into the next, and through a laptop mic. | Timed within 3 ms, and at most one note heard that wasn't played. On one string every note but at most one heard right. On the diagonal, as across strings for down and back twice and down once more, at most three not heard right in eighths and nine in sixteenths. Measured: none missed on one string; on the diagonal, nine of the 60 with each string ringing on in sixteenths at 120 bpm, none elsewhere; no extras. |
| The same walks across strings, every other pair of notes a fret up or down, the fingers kept down | 80 bpm in eighths and 120 bpm in sixteenths | No wrong note is heard as the one planned, its octave below ringing included |
| A click three times as loud as the pick, with the player 40 ms behind it | Heard back through the speakers | The click is taken for the pick when left in, and isn't once the canceller has taken it out |
| The spider walk, the click coming back 62 ms after it's played | The browser reporting 31, 62 or 120 ms. Then with headphones on, reporting 31. | Timed by the click as it's heard, the notes are within 2 ms on average whatever was reported. With no click heard, they read 31 ms late. |

**How a played run is heard in these tests** (`src/today/testing/run.ts`). The listener hands the timer each frame with whether it was loud enough to judge, which it knows from the frame's 16384-sample spectrum. The timer takes no spectrum of the frame itself, so here that spectrum would be taken for one yes or no: it was 59% of these tests' time. The timer goes by that answer or by the level of the frame's newest 43 ms, so where the newest 43 ms is over the gate the frame's own level isn't worked out. Nor is a spectrum taken of a slice whose every sample together holds too little energy to be over the gate, wherever in the spectrum it lies (a spectrum holds as much energy as the windowed samples it's made of: Parseval's theorem). A test plays runs both ways, with every frame's level worked out and with these two short cuts, and the notes heard must be the same.

The click's echo through the room is made once for each test file, not once for each run played: it was a ninth of the time left.

The same file checks how a group of notes is coloured on the walk's map: as its worst note, in time before near it, before early or late, before wrong or missed, the first of two as bad.

Why two misses are allowed: on the two lowest strings, a note that starts just as one a step away stops ringing brings too little that's new to stand out.

Why three are allowed across strings in sixteenths: a note picked just after a higher string brings little to the pick's band, 1.5 to 6 kHz, over that string still ringing there. Once, at 120 bpm on two strings, an E3 is heard an octave low, the B3 ringing on cancelling its 3rd and 6th harmonics. The times down and back after the first miss more than the first. On the diagonal in sixteenths at 120 bpm, with the fingers kept down, reversed, nine of its 72 notes are missed. That leaves a run short of clean, so such a run can step down when played well.

### The echo canceller

`src/common/audio/echo.test.ts` plays a note on every click and between, with the click coming back through a simulated room (`src/common/audio/testing/room.ts`). The figures are in [How well it works](timing.md#how-well-it-works).

- The app's click, louder or not, is taken out. So is a pure tone, as the cues are.
- The click is found whatever the delay, and whether or not the browser reports it.
- The click is followed as it drifts, and with part of the room moved.
- With headphones on, nothing is learned and no sample is changed.
- When a click reaches the microphone is measured to a tenth of a millisecond by the first beat, 20 to 140 ms after it's played, whatever the browser reports. It stays there under the guitar, and follows the clocks drifting apart to 0.3 ms. With headphones on there is no measure.
- A click with a note over it isn't learned from.
- An echo that stops is forgotten, and the other with it.
- After a gap in the audio, the echoes are learned afresh.
- Forty minutes after the last run, with each click a sample early or late by chance, the click is found in the count-in and measured within a tenth of a millisecond.
- A run of sixty beats, its last click over half a minute after its first, is measured by the first beat as a short one is.
- A click that comes back 3 ms later than it did is measured where it now is by the first beat. One that comes back 35 ms later is never measured where it was, and is measured by the first beat of the next run.

`src/common/audio/path.test.ts` holds the tracker those rest on, with no audio. A delay drifting by 100 parts per million is followed from the second hearing. A second sound first heard while it drifts doesn't throw the drift off. Over 200 sets of chance, a click is never further off than it's looked for, from a beat on to forty minutes on. A step in the path is taken from the hearing that shows it, and leaves the drift standing.

The frame tests check that frames are counted on by the audio they share, whatever the clock says, and not at all when they share none. Audio that a browser changes a little on each reading is counted on the same way, by where it's closest, a held note included. It still isn't counted on when it shares nothing, or matches only somewhere the audio's blocks can't put it.

### The echo canceller's diagnostics

`src/common/audio/capture.test.ts`, `wav.test.ts` and `replay.test.ts` check what `helioDiagnose()` keeps and how it's replayed.

- Overlapping frames are stitched into the audio as heard, and as cleaned. Audio never given between two frames is silence, and is noted. Only the last of the audio is kept, and a capture that has lost its first frames says so. Frames a browser changed a little in the reading are counted as changed, not as slipped, and aren't kept whole.
- The app's sounds are placed where they were played, cut short where they were called off, and left out if called off before they began.
- The log keeps its last entries, each sound by name. A click that never comes back leaves a search in the log each time it's played, with the numbers that decided it. A click whose frames came too late is noted as late, beside the gap they left.
- A WAV file of three channels of 32-bit floats reads back sample for sample, the quietest included. A 16-bit one is refused.
- A run with a gap, a reset, a frame counted a block late and clicks called off is captured, written to its two files, read back and replayed through a fresh canceller. The replay's log matches the app's, hearing for hearing. A capture of only the last of a run is replayed from where it starts, and finds the clicks afresh.

### How late the app hears a note

- The timing offset in use is the player's, or else the last one measured, or else none (`src/common/audio/latency.test.ts`).
- A run starts on the browser's figure and the last offset measured. Once the click is heard back it moves to the measure, says by how much the times already taken were late, and has the offset to keep.
- A measure that drifts by half a millisecond is followed without moving those times. One that jumps moves them. A click lost mid-run leaves the last measure standing.
- A run that begins with the click already heard is on the measure from its first frame.
- An offset the player set is kept to, whatever the click says, and nothing is measured.
- A calibration (`src/settings/timing/calibration.test.ts`) pairs each click with one pick from 150 ms before it to 150 ms before the next: a second sound in a beat isn't a second pick, and a pick 580 ms late is still its own click's.
- Of the sounds around a click the loudest is its pick: with the pick set down 100 ms ahead of every note, a tenth as loud, and a string brushed after, the offset is the notes' to within 5 ms.
- A click with nothing over a third as loud as the picks has no pick, and a pick half as hard as the rest still counts. With every other click missed and a quiet sound in its beat, the offset goes by the twelve picks.
- Heard by the note timer (`calibration.heard.test.ts`): sixteen notes, the pick set on the string 80 to 180 ms ahead of each. The timer reads those sounds 20 dB under the notes, and the offset is within 5 ms of the notes'. By the first sound of each beat it would be 99 ms early.
- A sound is as loud as its first 30 ms, and as its first 60 where its start was only put roughly: a tone that begins 30 ms after such a start reads 3 dB under its level, where over 30 ms it read as silence and its click had no pick (`startLevel`, in `src/today/timing.test.ts`). Out of the audio at either end it reads 0.
- The offset is where the picks land, in whole milliseconds, to within 5 ms, for picks 20 ms early to 240 ms late. Two picks fumbled and one missed move it by less than 6 ms.
- It waits for four picks, then moves with each, and goes by the newest twelve: a player who settles 30 ms later is followed there.
- An offset stays on the bar, which runs from 100 ms before the browser's figure to 400 ms after it.
- A saved offset is read back, the player's and the one measured, and one out of range or not a number is dropped.

### Sound cues

`src/common/audio/cues.test.ts` checks how loud a cue is played.

- A cue is played 12 dB over the volume slider's curve. It is at its loudest from 65% of the slider up, and never quieter further up.
- At its loudest, each cue peaks under full scale, so it doesn't clip.

`src/rhythm/metronome.test.ts` checks the same of the metronome's click.

- Both clicks peak where the loudest cue does.
- A click is played at the cues' level, whatever the volume slider is at.
- By ITU-R BS.1770 (`src/common/audio/testing/loudness.ts`) a click is 10 to 11 dB quieter than the countdown's tick, and no louder than that: it is a fifth as long.

### Counting down and drawing in time

- The countdown counts a count-in's four clicks 4 down to 1, from the first click, draining as they go. It counts seconds 3 2 1.
- The frame clock (`src/common/audio/sync.test.ts`) runs on a fake clock with a Mac's 32 ms output latency. It shows each click of a count-in on the refresh nearest when it's heard, at 120 and 60 Hz.
- The frame clock also works before the output reports when it plays, waits while the audio is paused, and stops its loop once nothing draws.

### The legend

`src/ui/legend/legend.test.ts` places a legend's popover on a 375 px phone screen:

- It opens under its button, right edges lined up.
- With no room left of its button, it slides right. At the screen's edge, it slides left. Either way it stays 8 px clear of the edge.
- With no room under its button, it opens over it.
- With room on neither side, it takes the roomier side and scrolls inside.

### Keeping the screen awake

`src/common/wake.test.ts` holds the screen wake lock against a fake browser, which lets every lock go while the page is hidden:

- With **Keep awake** on and the page visible, one lock is held, however often it's synced.
- Turned off, the lock is let go. Off, it's never asked for.
- Visible again after being hidden, the lock is asked for again.
- A lock the browser grants after it was turned off, or after the page was hidden, is let go at once.
- Turned off and back on before the browser answers, the lock is asked for once and kept.
- A refused lock, or a browser with no wake lock, is no error.

### The theme

`src/common/theme.test.ts` reads `index.html` and `src/ui/base.css` from disk:

- The page is served with the browser's bar (`theme-color`) the dark background, `--bg`.
- With a light theme saved, the script inline in `index.html` makes the page light, and the bar the light `--bg`. So it fails if the script's colour, or the storage key it reads, drifts from `base.css` and the settings.
- Nothing saved, the dark theme, or settings that can't be read leave the page dark.
- The app's own switch sets the palette and the bar, however often it runs.

`src/ui/contrast.test.ts` reads both palettes from `base.css`. In either theme, it fails when a pair of text and its ground drops under 4.5:1, or a mark or line and its ground under 3:1.

### Icons in a line of text

`src/ui/icon/icons.test.ts` reads a line that names an icon in braces, as the status lines do (*Try again from {gear} Settings.*):

- The icon is drawn where it is named, held to the word after it so a line never breaks between them.
- A line with no icons is its words. A name in braces that is no icon stays as written.

### Learn

**The barre shape.**

- The E shape is heard at the right fret, 0 to 12, under all twelve playing conditions.
- The open E and the shape at fret 12 are told apart at every strictness.
- An open G or C isn't taken for the shape, and a minor chord isn't heard as it.
- A barre with a string that doesn't ring still counts, and names the string.

**Notes on two strings.**

- The 24 notes have the right names.
- A note heard is judged right on its string to fret 12. A wrong one says which way to go: to the nearer fret, for the open string's note.
- A note becomes solid when it should.
- The next note is never the last one, and notes not yet solid come up more.
- Every note on both strings, plucked alone, in tune or up to 30 cents off, is heard as itself.

### Today and Drills

**The exercises.**

- The spider walk has its three finger orders, bounces off the high e back on the same frets, and names the finger for each note. On one string, each of the 24 orders, from every fret, is once down and back: plain, the walk it always was, the high e once; reversed or mirrored, the high e again backwards, 48 notes.
- Each shape is walked as written, down and back: its notes, its first and top groups, and the first group back. Reversed, mirrored and both are checked note by note against tabs, the reversed diagonal among them, its top group both ways at the turn.
- A shape that turns sooner than one string goes down and back again, bouncing off the low E, as many times as its run, its end groups once, is about as long as on one string: 44 notes on one string, 36 on a shape that spans two strings, 52 on three or four. Where the way back plays the group otherwise, the group at each end string is played both ways, at the top and at the low E between times down and back: 48, 40, 64 and 72 notes. Where reversing and mirroring play the walk as it goes down, it's the plain walk.
- On one string, reversed and mirrored are the same walk, and both together the plain one. Of every pattern, two share a ladder only if they make the same walk.
- A pattern's code reads back as the pattern, and nothing else reads as one. Moving a finger keeps the lowest string at the bottom.
- Up the neck from fret 5 in 1 2 3 4, reversed, the walk crosses the strings five times, the hand a fret higher each time: each string is played on 5 6 7 8, 9 8 7 6, 7 8 9 10, 11 10 9 8, 9 10 11 12, 120 notes, ending on the high e with the pinky on 12. Plain, the way back is 6 7 8 9. Every order, from every fret 1 to 8, plain, reversed, mirrored and both, is checked against the walk built from that rule, the string at each end played both times across; from fret 1 it's 216 notes. A shape across strings crosses once each time: 120, 100, 80 and 60 notes from fret 5, and the reversed diagonal is checked against tabs. The finger for each note is counted from its group's lowest fret, as the hand moves. A place the walk comes back to four times piles its notes, the one in view in front.
- The walk as Drills' stage reads it, each time across with its groups of four and their notes, is checked note by note: up the neck from fret 5, reversed, five times across, down on 5, back on 6 and so on to 9, six groups each, each note's finger and when it's played in its group. In place every time across is on the same frets, and a group the way back plays as the way down did is in the time across that reaches it first: the high e in the way down, on the diagonal the group at each end. For every pattern, in place and up the neck, the times across hold the groups and the groups the notes, each once and in the order played, each note on its finger's fret, and the notes are the walk's places.
- A walk up the neck is kept as its pattern's code with `u` at the end, and read back. A code kept before, with no `u`, is the walk in place, and a `c` code, from a walk never released, reads as nothing.
- Today's walk is an order **Basic** plays, in place, the same both ways: reversed, or up the neck, it isn't.
- The notes in view are the group being played and the next, on every shape. The right note is in front where the walk comes back to one, at the turn across strings too.
- Once a run is over, each place it played is counted: how many notes there, how many weren't right and in time, and the worst of those, or of them all where every one was.
- A key's five boxes, listed as they lie on the neck, are each above the one before and the next fingering round: 1 to 5 in G, 4 5 1 2 3 in C, 2 3 4 5 1 in F.
- Every scale pattern stays in its box, starts and ends on its lowest note, and never plays a note twice running.
- A scale as Drills' stage reads it is its way up, then its way down, each named for its way and on its box's frets, in the groups it's played in: each group and each note once, in order, in its group and its half. The way up ends on the top note. Up and back, the way down doesn't play it again; in threes, fours and thirds the way down starts on it, every group whole. Every box, in every pattern, in G and B♭. Box 1 straight goes up its strings' 3 3 3 3 2 3 notes, then down 2 2 3 3 3 3.

**Repeats** (`src/drills/repeats.test.ts`).

- Once through, a run is the exercise as it was: the same notes, the same squares on the neck, one time through. Every walk pattern is checked, and every box and pattern in G and B♭. The stage reads a walk as its times across, and a scale as its halves.
- The plain walk goes round again the way it turns at the high e: the low E group once, and the next time from the A string. That's 84 notes twice through, with no note played twice in a row. Reversed, the low E group is played both ways, and the note at the turn is played again, as at the high e: 96 notes. Mirrored across two strings, the group is played both ways, with no note played twice in a row.
- Up the neck, each time through starts again from the fret picked, down from the low E. From fret 5 that's 240 notes twice through: the first time ends on the high e at frets 9 to 12, and the next starts on the low E at fret 5. From fret 4, the first time ends back on the low E at frets 9 to 12.
- Up and back, a scale's lowest note is played once at each join: box 1 is 33 notes, then 32. In threes, fours and thirds it's played both times: box 1 in threes is 90 notes, then 90. Every box, pattern and key in G and B♭ is checked eight times through. Up and back, no note is played twice in a row, and each time after the first is the first without its first note. In a pattern of groups, a note is played twice at each turn and each join and nowhere else, and each time is the first whole.
- With a group to a click (threes in triplets, fours in sixteenths, thirds in eighths), every group of a scale starts on a click, up, down and eight times through: every box in G and B♭.
- The notes once, twice and eight times through: the plain walk 44, 84 and 324; reversed 48, 96 and 384; the diagonal 52, 100 and 388; the diagonal reversed 72, 144 and 576; up the neck from fret 1, 216, 432 and 1728; from fret 5, 120, 240 and 960; box 1 up and back 33, 65 and 257; in thirds 60, 120 and 480; in threes 90, 180 and 720; in fours 112, 224 and 896.
- Every walk, three times through, holds its passes, groups and notes each once and in order. Each time after the first plays the first's notes from its lead on.
- The neck holds the time through at the line and the first group of the next. Once through, it holds the whole run.
- The picks keep each exercise's times through, from 2 to 8, and read them back. Once through, or anything outside 2 to 8, is kept as nothing. The ladder's key is the exercise's, whatever its times through.

**The plan.**

- Each plan fills its minutes exactly.
- It brings in the scale once a box is learned.
- Today plays a scale in threes in triplets, on the ladder `scale:<box>:threes/triplets`, and every other pattern, and the walk, in eighths.
- The line before a run names the notes to a click for each note value: *a note on each click*, then *two*, *three* and *four notes to each click*.
- It turns its patterns and boxes from day to day, and ends with Rhythm every day.

**The tempo ladder.**

- It climbs a step after two clean runs in a row, and drops one after two in a row that aren't. A run of one kind starts the other's count over, so the two taking turns leave the tempo where it is. A ladder saved before runs that aren't clean were counted is read back. A clean run is judged right.
- Each pattern, each fret but 5, and each note value but eighths climbs a ladder of its own. The keys saved before the pattern editor are unchanged.
- Each ladder's key reads back as its exercise, and a key no exercise writes reads as nothing. Up the neck, each pattern, fret and note value has a key of its own, `spider:1324u`, reversed `spider:1324ru`; on one string mirrored is reversed there too, and both are neither. A `c` key reads as nothing.
- Drills' picks are read back safely, those saved before the pattern editor included. A walk up the neck is kept and read back; one kept on fret 9 starts on 8, and one in place stays on 9. A pattern kept with a `c` code is the plain walk, the rest of the picks kept. A walk's picks are played as Drills can: the plainest pattern, from a fret it moves up from.
- A walk up the neck's ladder is listed after the walk in place in its order and shape, and isn't Today's. One from fret 9, which it never starts on, isn't listed, nor one with a `c` code.
- Drills lists each ladder climbed, read back from its key, one at 60 bpm with only a run that wasn't clean counted among them, and the one picked: by finger order, then shape, then the way back, then fret, then note value. It tags the plain walk's from fret 5 in eighths, the ones Today climbs.
- The scales are listed first: by box, then pattern, then key, G first, then note value. A box learned, in G major, in eighths, is tagged as Today's. In threes it's the ladder in triplets that's tagged, and the one in eighths isn't. The keys a scale can be played in are the twelve, each once, G major first, then the rest from C.
- Once a walk is over, its tab stops on the first wrong note or note not heard, past any early or late; with none, on the first early or late; with neither, on the first note.
- **This run** writes a walk a line a time across, and on a phone two, the first with half its groups, one more where they don't share evenly, the second *on* with the rest: up the neck from fret 5, reversed, five lines of six groups, or ten of three; in place, the way back's five groups three then two; on the diagonal, three groups a time across, two then one. Every note is on a line once, in the order played, on six shapes.
- **This run** writes a scale a line a half, up then down, and on a phone two: box 1 straight, a line of six strings each half, or two of three. In threes, a half has more notes than the walk has on a line, so it goes on over two lines, of 24 and 21 notes each way, and four on a phone, of 12 at most. Every note is on a line once, in the order played, and no line has more than 24 notes, or 12 on a phone, for every box and pattern.

**Drills history.**

- A walk is saved as what was played and measured: its pattern's code, fret, note value and tempo, on the ladder or off it, in Today or not, each note's offset, and the notes at the wrong pitch.
- Saved and read back, a run gives each note the grade the stage gave it, and the same notes right and in time and clean verdict: a mixed run, two clean ones with a note late or not heard, one with a wrong note, and one with nothing heard.
- Saved runs are read back safely: a pattern that doesn't read, a note value there isn't, or no notes, and it isn't a run. The newest 200 are kept, and the totals cover the last 10 runs.
- A walk saved before its pattern played more notes, reversed on one string at 44, reads back with a grade for each of the notes it had.
- A walk up the neck is saved with `u` in its pattern's code, and read back. One saved with a `c` code isn't a run.
- A run played more than once through is saved with its times through and read back. Once through, it's saved as runs always were, and times through outside 2 to 8 read back as once.
- History rebuilds a saved run's times through from what it played: the plain walk twice is 44 notes, then 40 from the A string. A run played once, or one whose notes don't match, is drawn whole. The run is judged over all its notes.
- Runs played more than once through are kept beside runs saved before, each read back as it was.

**The neck following the hand** (`src/common/in-view.test.ts`).

- A view that scrolls sideways stays where it is while a stretch and a margin either side are in sight. Otherwise it moves as little as brings them in, either way, with what margin there's room for; a stretch wider than the view is shown from its start.

**The streak and the practice log.**

- The streak counts any practice, forgives a day off between two, ends on two in a row, and doesn't miss today until it's over.
- The log counts each day, fills in from runs and lessons saved before it existed, and is read back safely.
- The grid is laid out by week, with each month named.

## The fuzzer

`npm run fuzz` looks for what the chord judge gets wrong. It isn't a test: it has no pass or fail, it takes minutes, and neither `npm run ci` nor GitHub runs it. Run it before and after a change to how chords are heard, and compare.

It strums each of the 174 chords on guitars, mics and rooms picked at random, and plays each strum to the same judge the Chords view uses. Some strums are right. The rest have one mistake: a string left out, a string deadened, a finger a fret too high or low, or an open string that should be muted. Then it reports:

- how many right chords never counted, and how often a ringing string was called silent
- how long after the strum a chord counted
- how many mistakes counted as right, by kind
- the chords, strings and mistakes it goes wrong on most

Mistakes that make no sound of their own are left out of the figures, such as a missing string an octave above another one.

| Command | What it does |
| --- | --- |
| `npm run fuzz` | Every chord and every string: about 45,000 strums. It took 5 to 6 minutes on a 14-core machine, and takes a sixth of that since the FFT was made quicker: 161 s against 990 s on the same night, a night that machine was short of cores, with every strum's outcome the same |
| `npm run fuzz -- --every 10` | One strum in ten, for a quick look |
| `npm run fuzz -- --chords Em,G --kinds right` | Only these chords, only played right. The kinds are `right`, `silent`, `deadened`, `fret` and `extra` |
| `npm run fuzz -- --level strict` | Judged as on another strictness |
| `npm run fuzz -- --save outcomes.jsonl` | Saves every outcome, one to a line |
| `npm run fuzz -- --replay Em:right:12` | One strum from the report, frame by frame: what was heard, and how sure the judge was of each string |
| `npm run fuzz -- --replay Em:right:12 --simplify` | The same, on the plainest guitar it still goes wrong on |
| `npm run fuzz -- --replay Em:right:12 --wav em.wav` | The same, saved as a WAV to listen to |
| `npm run fuzz:learn` | Learns the string check's points again, and prints the table for `src/common/audio/string-ear.ts` |

A strum's name is its seed, so `Em:right:12` is the same guitar and the same strum every time, whatever else is run.

**On 17 December 2026**, the whole run gave these figures at Normal. "Before" is the judge that looked only for each string's own note.

| | Before | Now |
| --- | --- | --- |
| Right chords that never counted | 2.7% | 1.7% |
| Right chords with a ringing string called silent | 6.2% | 1.0% |
| Counted after the strum, median | 0.34 s | 0.54 s |
| A string left out, counted as right | 2.9% | 0.4% |
| A string deadened, counted as right | 39.8% | 1.1% |
| A finger one fret off, counted as right | 2.4% | 1.9% |
| An extra open string, counted as right | 8.5% | 7.7% |

The guitars are simulated, so these figures compare two judges. They don't say how often the app is wrong on a real guitar.

## End-to-end tests

The tests drive the real app in Chromium. `e2e/fake-mic.ts` replaces the microphone: `getUserMedia` returns a stream that the test plays synthesized strums into, and it's the one input listed. `choose()` in `e2e/fixtures.ts` picks from a dropdown as a player does: it opens the list and clicks the row.

### The intro and the microphone (`intro.spec.ts`)

- A first visit opens the intro, and asks for the microphone only when told to.
- The intro hears a strum. The noise gate set there is the one in Settings, and the tone chosen is kept.
- Skipping the intro leaves the microphone off until Start.
- A later visit the browser would ask about waits for Start.
- The microphone is let go while another window or tab has the player's attention, and comes back with them.

### Chords (`trainer.spec.ts`, `barre.spec.ts`)

- The app loads with the microphone on.
- Without a microphone, Start says to try again from Settings, with the Settings button's gear drawn in the line.
- In Practice mode, a wrong note on the top string is called out (*a stray F is ringing*), is never shown as right (no check) and doesn't move on. The right chord does.
- A string left out is called out.
- A run counts down 3 seconds before the first chord, with the seconds left on the Start button and the bar along the stage draining.
- In Challenge mode, chords played in time are scored right. Chords that time out count as the whole limit (*misses count as 1.0 s*).
- `Space` starts and stops a run, and `T` opens and closes the tuner, but not while Settings is open.
- The microphone's **Input** in Settings opens its list over Settings, whole and the input in use marked. `Escape` closes the list, and only the next `Escape` closes Settings.
- Challenges are shuffled or in the order picked.
- The side panels fold away, and stay folded after a reload.
- The screen is kept awake as the app loads. **Keep awake** turned off in Settings lets it go, and stays off after a reload.
- A screen lock the browser refuses is asked for again at the next key or click, and then kept.
- History saved under the old app name carries over.
- Past runs are rows of a table under its headings, at desktop and phone width, and a run with no remark has no blank row for a screen reader.
- A run of barre chords alone shows the chord's name, where it is played and its chart. It counts the barre G (E shape, fret 3), with a check, and not the open G, and keeps the name and place when `H` hides the chart.
- The barre chords picked survive a reload.

Settings is in two columns on a wide screen, level with each other, with every section showing and nothing to scroll, at 1280 by 720 and at 1440 by 900. At 1000 px wide it is in one column.

### Guitar tone (`tone.spec.ts`)

- A distorted guitar on the clean tone brings up the offer to switch. Switching lets it be judged right.
- The acoustic tone never offers it.
- Very heavy distortion on the distorted tone brings up a warning that can be dismissed.

### Rhythm (`rhythm.spec.ts`)

- A progression strummed in time scores every strum and every bar.
- A bar with a wrong note is called out.
- A progression and pattern of your own are kept and played, in eighths or sixteenths. Each slot is drawn the same in the editor and the lane: a dot for a rest, an arrow the way it's strummed.
- A pattern of only rests asks for a strum.
- A run played shows in History with the score the results gave, and is still there after a reload.
- A run stopped after a bar is saved as stopped early.
- Export holds every run. Clear deletes only the Rhythm runs, and a Chords run survives.
- **Legend** on the stage is hidden until pressed. Escape closes it and gives the button back its focus. Space on the button opens it without starting a run. A run goes on with it open. The progression's chord names keep their case.
- The count-in counts down its clicks.
- Switching views stops a run. The view menu works by mouse and keyboard. The tuner button opens the tuner and closes it back to that view.
- The strumming pattern is picked from its list by keyboard: `↓` opens it on the pattern played, the arrows, `Home` and `End` move through it and round its ends, `Escape` closes it, and `Enter` picks. `Space` opens the list and picks a row, and starts no run.

### Learn (`learn.spec.ts`, `scale.spec.ts`)

| Lesson | What's checked |
| --- | --- |
| Barre chords, lesson 0 | It hears the open E, follows the shape up the neck, and can be moved by hand. Part 3 sums up the shape where it was last picked or played. The lesson is done once finished there, and stays done. |
| Barre chords, lesson 1 | It asks for a note on a string, says where a wrong one is and which way to go, and counts the right one. It shows where a note not found in time was. The path shows that it's under way. |
| Barre chords, lesson 2 | It asks for each shape in turn and hears it anywhere on the neck. The E shape at fret 8 counts for the A shape at fret 3 it sounds like. It keeps the shapes played, and is done once all eight are. |
| Barre chords, lesson 3 | It gives its hints one at a time, doesn't take the major chord for the minor, and counts the chord in either shape. A clean run finishes it. |
| The major scale, lesson 0 | It follows one octave up the low E string, and says how far off a wrong note is. |
| The major scale, lesson 1 | Each circled note played builds box 1 a note further, crossing strings past the pinky. |
| The major scale, box 1 | Played up and back down with no wrong notes, it is a clean run. A wrong note spoils the next. |

The tuner also opens over a lesson and closes back to it, where the player was, and the lesson leads back to the path.

### Today (`today.spec.ts`)

- The Drills block opens Drills on the day's spider walk in eighths, plain, though Drills was left on a pattern of its own. The walk is written as tab, 44 notes, the way back playing each string's four again from the B down to the low E. The neck has the same 44 notes, the second at each place waiting behind the first, and the first two strings' groups standing out, the first group's four frets on the low E shaded.
- Played clean, the walk climbs the tempo ladder and adds to the grid. Drills' History keeps it, said to be played *in Today*.
- A scale played to the end in Drills, once the block's time is up, leaves the Drills block to do. A walk played to the end there then finishes it. So does a walk up the neck.
- The Chords block is played in its own view, with the bar there, and is done by a Chords run.
- The day is kept across a reload.
- With box 1 learned, on a threes day (19 December 2026) the scale block's line reads *60 bpm Triplets 90 notes*, and the line before a run says *three notes to each click*; the day after, in fours, *60 bpm Eighths 112 notes* and *two notes to each click*.
- A block skipped can be taken back.
- A block done sets off confetti that's gone in a few seconds. A block skipped, or one done with reduced motion asked for, sets off none.
- The plan moves on by itself to the next block unless the player stays, and goes back to Today once it's all done.
- The plan is done, counts, and starts a streak once every block is done or skipped.
- The streak counts any practice, and carries on over a day off.

### Drills (`drills-*.spec.ts`)

A file an area: the tempo ladder (`drills-ladder.spec.ts`), the pattern and the way back (`drills-pattern.spec.ts`), the walk up the neck (`drills-up-the-neck.spec.ts`), **Preview** and the tab (`drills-tab.spec.ts`), the neck's piles, the stage's line and **Legend** (`drills-stage.spec.ts`), History (`drills-history.spec.ts`), the scale boxes (`drills-scales.spec.ts`), and **Repeats** (`drills-repeats.spec.ts`).

- The spider walk, in the order and from the fret picked, is played at its own rung and climbs it when played clean. The same order from fret 5 shares Today's rung.
- The fret steps from 1 to 9 and no further. Drills starts on fret 5, in quarters. A change of fret leaves the neck's shading where it is, with nothing fading across it.
- The picks can't change during a run, and are kept across a reload.
- The run counts on the grid, and the count-in counts down its clicks. Before a run, nothing is said under the neck, and the line takes no room there.
- The tempo set by hand is kept across a reload with the ladder off. Runs are played at it without moving the ladder.
- With the ladder on, setting the tempo moves the rung and starts its clean runs over. **Tempo** says *on the ladder* only while it's on.
- A run that isn't clean, on a ladder saved before such runs were counted, leaves the tempo. It fills a crossed square on the rung below, ends the clean runs counted, and says one more is a step down. The second in a row drops a step, and both counts start over.
- The ladders climbed are listed under the stage, the one picked marked. The ladder is drawn, with no sentences in its card: the rung picked between the one above, a square to fill for each clean run, and the one below, a crossed square for each run that isn't. On a desktop the rungs lie on their side, the one below at the left. The rungs move with the tempo. The **i** beside the card's name opens what the ladder does, and a click elsewhere closes it. Picking a row sets its finger order, fret and note value. A run under way locks the list.
- The walk is played in the note value picked, quarters to start with. Quarters climb a rung of their own while eighths stay put. The note value is kept across a reload.
- **Legend**, on the neck's card, opens its groups for the walk, **Neck**, **Tab**, **Map** and **Timing**, each item what it says, the other groups' quieter notes among them, the neck's tick drawn as on the neck once a run is over, the tab's swatches each before its words, and what makes a run clean. A click elsewhere closes it.
- The pattern is the first thing in the Spider walk panel, beside the stage, with the run's settings under the stage. It's on **Basic** or **Advanced**. **Advanced** opens the pattern editor there in place of the order buttons, and the one picked is kept across a reload. Each shape changes the walk on the stage, its first two groups standing out on the neck and only the first group's places shaded. An empty square shows the ghost of a dot, and a square with its dot none. A tap on an empty square moves a finger, the lowest string kept at the bottom.
- Back on **Basic** with a pattern the order buttons don't play, none is pressed and *custom pattern* is said. Pressing one plays it on one string.
- **Preview**, the stage's own, at the right end of its foot, in line with **Start** and as tall, with **Start** in the middle and none in either panel, steps the stage's neck and the tab's line together through the pattern's notes in the order played, the group shown shaded, with no run counted, the tab's note read once it rests in the box on the line. Before it, the first note is on the line and outlined. **Stop** ends it where it is, the tab and neck staying on that note. Another pick ends it and brings the walk back to its first note, and left alone it ends on the last note. A run ends it too. During a run it's disabled.
- The walk is written as tab, a fret number a note, 120 of them up the neck from fret 5 reversed, the first on the line, in the box. The tab's note is read as the player sees it: the note whose middle is the box's, on the line. The line over the neck says *Down, frets 5 to 8* and *Next turn: fret 6*, and the map has 30 marks, the one on the line marked. A mark pressed brings its group to the line, scrolled there, with the line over the neck and the neck's outlined square going with it, the whole walk still on the neck and the group at the line and the next standing out. The map takes the keys: an arrow a group, **Page Up** a time across, **End** the last group, where the line has no turn to come, and **Home** the first, the tab saying the first is on the line all the way as it scrolls back past the notes between, the box staying at its string and no note changing its look as it passes. The tab scrolled by hand settles with a note on the line, and the neck shows it; as it settles, watched frame by frame, the box is on the line, the line never shows through it, and the box's copy of the notes is where the notes are. In a preview the tab moves by its transform, the view never scrolled. Each slide takes half a preview's note at most. Watched frame by frame for a second, the box is on the line every frame, opaque and over the line, its copy of the notes where the notes are, the tab rests on its notes for more than a quarter of the frames with a note in the box, and no note changes its look. With reduced motion asked for it steps at once, the note it's on in the box on the line.
- Once a walk is over, played with a late note and then a note not played, the tab's line and its box are gone and the tab stops on the note not played, in the middle, ringed, no note in a box. There's no line over the neck. The neck has each of the walk's 24 places once: 22 ticked, the late note's and the missed note's each *1*, tinted as the worst, titled with how many times the place was played. The map colours each group as its worst note and marks the missed note's; a mark pressed brings its group to the middle, the neck keeping its count. **This run** writes the run as tab, a line a time across, *Down, frets 5 to 8 22 of 24* and *Back, frets 5 to 8 20 of 20*, the 44 notes in their grades' colours, the missed note titled *not heard*, a rule between groups, the lines' notes a column apart, one over another. At 390 px wide it takes two lines a time across, the second *Frets 5 to 8, on*, each with its own count, and the neck goes, the tab and the map staying, nothing sideways. Another pick starts the stage over: the line and its box back, the first note in it, the neck the walk's 44 notes again, the first two groups standing out, This run's tab gone.
- A place the walk plays three times piles its notes whole on the neck, two behind the one in front on the low E: no square passes the neck's foot and the neck doesn't scroll up and down, before a run and through a whole preview. On a desktop under the longest pattern's name, the diagonal reversed and mirrored; on a phone 320 by 568 px up the neck from fret 7, reversed, since that name leaves the neck there a few px short before a run.
- The stage's line sets a walk's facts apart: each is whole on its line, the shape has its drawing before its name, and **Reverse** and **Mirror** their icons. A line too long to fit beside the tempo has the tempo and notes under its start, on a desktop and on a small phone, where no fact runs under **Legend**, *up the neck* included. The plain walk's fits, level with the tempo. **Legend** is at the stage's top right each time, level with the line's first fact. A ladder's row has the order over the fret at the left and the tempo over the note value at the right.
- **Custom…** empties the dots, and the order tapped on them is played once whole, kept in the list, and kept across a reload. Picking from the list stops an order being entered. The list opens and moves from the keyboard. A saved order's **X** removes it, and the walk played in it goes back to 1 2 3 4.
- The way back is **Reverse** and **Mirror**, a word each, and the editor holds no sentences. Reversed on one string, the walk is 48 notes. On one string **Mirror** is off and can't be turned on. Across strings, the four ways make four walks: reversed, the walk stays on the plain walk's squares; mirrored, the shape is the other way up. A mirrored walk taken back to one string is kept as the reversed walk it plays.
- The way back is the Spider walk panel's, after the pattern and before the fret, on **Basic** after the order buttons and on **Advanced** after the editor. On **Basic** it's **Reverse** alone. Reversed, an order **Basic** plays is pressed, with no *custom pattern*, and another order picked keeps **Reverse**. It climbs a ladder of its own, `spider:1234r`, not tagged **Today**. A pattern of its own across strings, reversed and mirrored, taken back to **Basic** and an order picked, is on one string, still reversed, **Mirror** gone.
- **Walk** is **In place** to start with, and **Up the neck** has a sentence saying what it does. Up the neck from fret 5, the stage's line says *up the neck from fret 5*, the walk is 120 notes, reversed too, and the neck draws frets 4 to 13. The map names each time across by its fret, 5 to 9, six groups each, and the line over the neck says where the hand is and where it turns to. Its ladder is its own, `spider:1234ru` reversed, its tile *Reversed up the neck from fret 5*, not tagged **Today**. The fret goes to 8 up the neck, the walk twice across there, and to 9 in place; picked up the neck from 9, it starts on 8. On **Advanced** the choice is where it was, **Mirror** off on one string, and the diagonal up the neck from fret 8 is 24 notes. Back on **Basic** it's a custom pattern; an order picked puts it on one string, up the neck still.
- A walk up the neck is played to the end, counts on the grid, and is kept in History as *1 3 2 4 up the neck from fret 8*, a tick for each of its 48 notes. **This run** writes it as tab, *Down, frets 8 to 11 0 of 24* and *Back, frets 9 to 12 0 of 24*, every note not heard. Another run takes the tab away as it starts, and stopped, isn't written, though the stage shows how it went.
- Up the neck from fret 1, on the diagonal reversed, the neck draws frets 0 to 13, all in view on a desktop. On a phone 390 px wide, with reduced motion asked for, the neck is wider than its room and scrolls sideways inside the stage, never the page, the strings' names staying in view. Through a whole preview and a whole run, every note standing out on the neck, the group being played and the next, stays on screen in the neck, each frame, and the neck moves on with the hand. History draws a run of 216 notes, the longest walk there is, its ticks inside the card.
- Reversed, two strings across, played clean, climbs a ladder of its own. It's listed with Today's, with its shape and the Reverse switch's icon. Picking a row sets the whole pattern, fret and note value.
- A walk played to the end shows in History, which said *No runs yet.* before. Its row has the walk with its shape's drawing and the Reverse icon, the note value, the tempo, and the notes right and in time the stage and **This run** gave. Its strip has a tick for each note, those right and in time coloured so, and it says *clean*. **Legend** says what the ticks' colours mean and what makes a run clean, and sits on the card's heading line at the right, on a desktop and on a small phone, where **Export** and **Clear** go under it. The run is kept across a reload. **Clear**, once accepted, brings back *No runs yet.* and leaves the ladder's rung as it was.
- The Scale panel has the key and the pattern first, a list each, side by side, then the boxes. A list's name is over it, not beside it, and so is **Index finger on** over the walk's fret. Each box has its frets in the key under its number, and the boxes are listed lowest first: 1 to 5 in G major, and 3, 4, 5, 1, 2 in D major, on frets 2–5, 4–8, 6–10, 9–12 and 11–15.
- Picking a box puts the scale on the stage, every box open: its key, box and pattern on the line, the key and box number marked, each square numbered by its place in the scale, with no root in yellow or note strip. Under the neck, box 2 of G has *reach, index, middle, ring, pinky* under frets 4 to 8, a square's title says its finger, a stretch included, and the neck's name for a screen reader says the fingers are named. **Legend** reads its neck, tab and map, as the walk's does, in the scale's words, the fingers' names and *reach* among them. Its panel says *On the stage*, with its box filled; the Spider walk panel says what it would play, its picks outlined and its square hollow.
- A scale's stage is the walk's. Before a run, box 1 of G straight: the line over the neck says *Up, frets 2 to 5*, with no turn to come; the neck has a square a note, the first, the low E's F sharp, numbered 7; the tab has a fret a note, the first on the line in its box, *The scale as tab* to a screen reader, and each half named over it; the map, *The scale's groups*, has a mark a string, *up* then *down*. **Page Up** on the map brings the way down to the line, its first note the high e's fret 3, and **Home** the first note back. A preview steps the neck and the tab together. Played with the third note late and the seventh not played, the tab stops on the note not played, ringed, its line and box gone, and the line over the neck goes. The neck counts the box's 17 places, 15 ticked, the late one and the one not played each *played twice, 1 not right and in time*, the top note *played once*. The map's marks take their worst note's colour. **This run** writes a line a half, *Up, frets 2 to 5 15 of 17* and *Down, frets 2 to 5 16 of 16*, and on a phone two each. In threes, with nothing heard, a half goes on over two lines, *Frets 2 to 5, on*, their notes a column apart, and on a phone eight lines in all, with nothing sideways.
- There's no switch between the two. The pick a panel already has, **Basic**, **Advanced**, the key, the order and a ladder of either kind put its exercise on the stage. **Preview** steps through whichever is on the stage, and a pick in the other panel ends it.
- A scale played clean climbs its own ladder: box 1 in G major in eighths, tagged **Today**, a step up. In D major the box moves up the neck, from fret 9, and climbs a ladder of its own. No box or key can be picked during a run.
- **Notes to a click** and **Tempo** are the exercise on the stage's, each kept for its own, across switching and a reload.
- **Triplets** are in **Notes to a click** for a scale in threes alone. Picked, box 1 is 90 notes in triplets, kept across a reload. Changing the pattern to Fours puts the scale back on eighths and takes Triplets off the list.
- **Show** has **Fingers**, in the card under the stage, on to start with (`drills-stage.spec.ts`). The walk from fret 5 has *index, middle, ring, pinky* under frets 5 to 8, and the neck doesn't scroll up and down for them. Up the neck, the names are under the hand: at the second time across, frets 6 to 9. Off, the names go, the walk's and a scale's, and so does their line of **Legend**. Switched during a run, the run goes on. Off is kept across a reload.
- **Your ladders** is under the stage and its settings, as wide as they are, its tiles side by side: a scale's, then the walks'. Picking a scale's puts it on the stage with its box, pattern, key (B♭ spelled as it is, though set in capitals), note value and tempo; picking a walk's, its fret, note value and tempo.
- A scale run is kept in History, under **Exercise**, as its box, pattern and key, the box and key marked, *off the ladder*, a tick for each note, and across a reload. **This run** counts it, *0/33*, and writes it as tab, a line a half, on the box's frets three up: *Up, frets 5 to 8*, *0 of 17*.
- Under the boxes, the lesson that teaches the box picked: learned, a check, *Learned in lesson 2* and **Revisit**; not yet, *Taught in lesson 3* or *4* and **Go to lesson**, which opens it.
- **Repeats** starts on 1×, with − off. At 2× the meter says *84 notes 0:21* and the line *Repeat 1 of 2*. The tab holds all 84 notes, with one stronger rule named *Repeat 2, down, frets 5 to 8*, the neck 48 squares, and the map a row of two over its first time's eleven marks. At 8× it's 324 notes and 1:21, with + off. The scale keeps its own: 1× until it's picked, then 3× of box 1 is 97 notes and 0:49. Each is read back on a reload, and back at 1× none is kept. **Preview** counts once through.
- A walk played twice through with the fake mic, with one note of the second time not played, is one plan: each note a slot after the one before, the first on the downbeat. The settings are locked during the run. The line says *Repeat 1 of 2* and the neck has 48 squares; across the join it says *Repeat 2 of 2*, with no second count-in, and the neck has 40, the map's second time ringed. Over, it's 83 of 84. The neck counts the D's fret 5 played 4 times and the low E's 3. **This run** has two closed folds, *Repeat 1 44 of 44* and *Repeat 2 39 of 40*, and the second opens to its tab with the missed note. A mark of the first time brings it back to the line. History has the run as *2× through*, in two rows of 44 and 40 ticks, the second's under the first's from the fifth on, beside an older run's single strip. A reload keeps both, and Export has the older one with no times through and the new one with 2.
- Today's walk block opens Drills at 1×, even with the walk kept at 4×.

### Phones and tablets (`mobile.spec.ts`)

On a touch screen 320, 390 and 768 px wide, and on a phone on its side:

- No view scrolls sideways: Today, Drills, Chords, Rhythm, both Learn paths, a lesson and the tuner. Drills has eight runs in its History, walks and scales, each as wide as a row gets.
- The view menu, tuner and Settings buttons are on screen, and at least 44 px each way.
- The open view menu is on screen. So is Settings, and its content doesn't scroll sideways.
- With the last setting brought into view, **Close** is still on screen: only the content of Settings scrolls.
- Drills' panels, with the pattern editor open, don't scroll sideways, nor with the walk up the neck. The editor's shapes, the squares of its neck, **Basic** and **Advanced**, **Preview**, **Order**, and each row of the open list and its **X**, **Reverse** and **Mirror**, **In place** and **Up the neck**, the fret's − and +, each box, the link to the box's lesson and each panel's head are at least 44 px each way. The open list is on screen. **Preview**, tapped with the stage scrolled away, brings the neck and the tab back into view, the tab alone on a phone on its side, where there's no neck; the tab, moving, doesn't scroll the page sideways.
- Chords' cards come one under the other: the stage, the run's options, the **Chords** and **Barre chords** cards, **This run** and History.
- Drills' cards come one under the other: the stage, the run's settings, the Spider walk and Scale panels, the tempo ladder, **This run** and History. The rungs stack on a phone held upright, the one above on top, and lie on their side on a tablet or a phone on its side. Held upright, **Legend** is at the stage's top right. A panel folded stays folded across a reload, saying what is on the stage, and the other stays open.
- Every other dropdown, and each row of its open list, is at least 44 px each way too: **Notes to a click**, the scale's **Key** and **Pattern**, **Progression**, **Strumming**, a bar's chord, and **Input** in the tuner and in Settings. Each open list is on screen with the row picked in view, and the page doesn't scroll sideways.

On a phone on its side, 844 and 667 px wide, and on a phone 320 px wide, a run under way has its whole stage on screen. The test doesn't scroll: **Start** brings the stage into view.

- Chords: the chord, its chart, the bar running down and **Stop**.
- Rhythm, on its side only: the chord, its chart, the strums, where the run is, the bar and **Stop**.
- Drills: the neck, the tab and the map, where the walk is, the bar and **Stop**; on its side the tab and the map, with no neck. The same for a pattern of its own across strings, its long name over the neck before **Start**, and for a scale in threes in B♭.
- The tuner, on its side only, scrolled to: the note, the needle, what to do and the strings.

Each stage is checked as soon as its run starts, during the count-in. The first chord, the lane, the neck and the tab already show then.

On a phone, a tap shows a title's text, which has no hover to show it, and the next touch puts it away. So does a day on the activity grid. With a mouse, a title is left to the browser.

### The theme (`theme.spec.ts`)

- The app opens dark on a device that prefers light: no light attribute, a dark body and colour scheme, and a dark browser bar.
- The theme button switches to light and back. Its name says what a press does (*Switch to light theme*), and it shows a sun in dark, a moon in light.
- The theme picked is kept across a reload. With the app's own script kept from loading, a saved light theme is on already, so the page never shows dark first.
- On a touch screen 320 px wide, in Chords and in a lesson, the theme button is at least 44 px each way. The page doesn't scroll sideways, the view menu and the three buttons are whole, and the name beside the logo is all there or not shown.
- Keyboard focus on the theme button shows the 3 px focus ring.

### The component gallery (`ui.spec.ts`)

- `ui.html` shows an example of every component in `src/ui/`'s folders (the gallery's own left out), each drawn, and a swatch for the colours; nothing is logged as an error. A component added to the library without an example fails it.
- The gallery's theme buttons switch the page between dark and light, without changing the theme the app keeps.
- **Both themes** shows the gallery twice side by side, dark and light, each as tall as the room under the bar; **Phone** shows it in one frame 390 px wide.

### A number typed or stepped (`stepper.spec.ts`)

- In the gallery, a click on a stepper's number picks all of it, and what is typed takes its place. Enter keeps it and leaves the box, and so does leaving the box. A number between the buttons' steps is kept as typed, and the buttons step from there. One past a limit becomes the limit, and that button goes off. Escape puts the old number back, an empty box changes nothing, and letters aren't taken. Up and Down step it as the buttons do.
- A stepper with words before its number is read out with them (*Fret 5*), and a press on the words is a press on the number. A sign for a unit sits against the number (*3×*). A time is kept to a tenth of a second, a comma read as the point. With typing turned off the buttons and the arrow keys still step it. Disabled, neither the number nor a button works.
- In the views a typed number is kept and saved: 93 bpm in Rhythm, where the buttons step by 5; 4.3 s for a chord, where they step by half a second; 101 bpm in Drills; 442 Hz in the tuner. A fret typed past where the walk fits becomes the highest that does.

### The timing offset (`calibration.spec.ts`)

- **Calibrate** plays the click, and the line waits for four picks. With a pick on each of fourteen clicks and then fourteen picks 40 ms behind theirs, the line follows by 40 ms, give or take a block of the browser's audio. The offset is saved as it moves, and Settings then says it was set by you.
- A Drills run under Settings stops as a calibration starts. After the calibration, a run played as far behind the click as the picks were reads on time: the middle note within 10 ms, and all but two at most within 30.
- The offset is set by hand a millisecond at a time, or typed. Past either end of the bar it stops at the end. It is kept across a reload, and **Reset** goes back to the one measured.
- With everything the app plays fed back into its microphone, a Drills run measures the offset from its own click and Settings shows it. Once the offset is set by hand, a run measures nothing.
- The section fits a 375 px screen, with the line at either end of the bar and while a calibration runs.

### Timing (`sync.spec.ts`, `echo.spec.ts`)

- Each number of a count-in, in Chords, Rhythm and Drills, reaches the screen within a refresh of its click, as the browser says it's heard. So does each note lit as due in Drills.
- With everything the app plays fed back into its microphone, over the hiss of a quiet room, each click of a Drills run is found, learned from, and explained by its echo, click after click, with the delay not moving.
- The same holds in a browser that changes the audio a little each time it's read, so that no two readings of the same audio agree.
- The same way, `helioDiagnose()` during a bar of Rhythm downloads a report and a capture with the same time in their names. The report has the clicks played and heard, the microphone's settings and how the frames came. The capture has three channels, with the clicks on the microphone's and on the played one. No frame slipped. Replayed, it is heard as the app heard it.
