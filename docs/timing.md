# How Helio keeps time

Three things make timing against a click work: finding when a strum began, drawing in time with the sound, and keeping the app's own click out of what the microphone hears.

- [Timing a strum](#timing-a-strum)
- [Drawing in time with what's heard](#drawing-in-time-with-whats-heard)
- [Taking the app's own sounds out of what's heard](#taking-the-apps-own-sounds-out-of-whats-heard)

## Timing a strum

Frames come every 40 ms, which is too coarse to time a strum. So on the frame that spots a strum (spectral flux, up to 3 kHz), `locateOnset` in `src/common/audio/listener.ts` pins it down:

1. It band-passes the last 0.1 s of audio to the pick-attack band, 1.5 to 6 kHz.
2. It measures the energy in 1 ms blocks.
3. **The trigger.** It finds the step up: the next 10 ms against the 20 ms before. It takes the first step nearly as big as the biggest. A louder string later in the strum then doesn't pull the time late.
4. **The picker.** A step that looks 10 ms ahead is already big 10 ms before the attack. So the trigger doesn't give the start: it gives the 10 ms the start is in. In that stretch the picker takes the sample that best splits the audio into two parts, each of one loudness: what came before, and the attack.
5. **The look back.** Over a chord still ringing, a strum's first string can add so little energy that the trigger takes the string after it. So `locateOnset` looks up to 30 ms back from the start it placed for a string struck sooner. It fits a linear predictor (`src/common/audio/predict.ts`) to the 30 ms before those: weights that give each sample from the 32 before it, at 12 kHz. A chord ringing on is predicted almost exactly, its beating included. A string struck is not. So the first 2 ms where the predictor's error is big enough is where that string is, and the picker pins it on the error. Big enough is both 8 times the error the predictor left where it was fitted, and a tenth of the error at the start already placed.

A single note is placed the same way (`NoteTimer` in `src/today/timing.ts`).

On synthesized sound the median error is under a millisecond, for strums and for single notes, clean or through an amp. A note out of silence is placed within half a millisecond of where it begins.

**Where the method comes from.** Seismology and ultrasonic testing read an arrival time in the same two stages. A short average over a long one (their STA/LTA, the step here) finds the arrival reliably but times it crudely. A picker then pins it. The picker here is the AIC picker in the form Maeda gave it in 1985 (*Zisin* 38, 365–379), which Kurz, Grosse and Reinhardt carried to acoustic emissions and ultrasound in "Strategies for reliable automatic onset time picking of acoustic emissions and of ultrasound signals in concrete" (*Ultrasonics* 43, 2005, 538–546). At each sample k of a stretch n samples long it works out k ln(mean square before) + (n − k) ln(mean square after), and takes the sample where that is least. Its known weakness is a faint arrival in noise, and [a 2024 reassessment](https://doi.org/10.1121/10.0024337) finds that it leans on the stretch it is given. Here the trigger chooses that stretch.

The look back comes from the same field, and from music. Seismology times an arrival in noise that isn't white by fitting an autoregressive model, which is a linear predictor, to the noise, and picking where the model stops holding: the AR-AIC picker of Sleeman and van Eck, "Robust automatic P-phase picking: an on-line implementation in the analysis of broadband seismogram recordings" (*Physics of the Earth and Planetary Interiors* 113, 1999, 265–275), after Morita and Hamaguchi (1984) and Takanami and Kitagawa (1988). Here the ringing chord is that noise. Lee and Kuo found note onsets in music as peaks in a linear predictor's error ("Musical onset detection based on adaptive linear prediction", ICME 2006), and Glover, Lazzarini and Timoney added linear prediction to real-time onset detectors ("Real-time detection of musical onsets with linear prediction and sinusoidal modelling", *EURASIP Journal on Advances in Signal Processing*, 2011).

The second bar, a tenth of the placed attack's error, is there for a real pick. On a real recording the predictor's error rises by up to 20 dB for 5 to 15 ms before a note's attack, as the pick touches the string, but stays at least 25 dB under the attack itself. A strum's first string, in the synthesized strums, is within 7 dB of the string the trigger took.

Until December 2026 steps 4 and 5 were missing, and the first big step was taken as the start. Every note read about 7 ms early, and a note out of silence 9 ms.

Two things to know:

- **The click sounds like a pick.** The metronome's click is in the same band as a pick's attack, so nothing here tells them apart. A click heard back through the speakers is [taken out of the audio first](#taking-the-apps-own-sounds-out-of-whats-heard).
- **Latency is the browser's estimate.** Expected strum times allow for the audio output and input latency the browser reports. If every strum leans the same way by a similar amount, that estimate may be off for your setup.
- **A strum's first string can be lost in a room's hiss.** The trigger takes the first step within 60% of the biggest, so a quiet first string under a chord still ringing is passed over, and the look back has to find it. In a noisy room, or with a quiet mic, the predictor's error at that string is no bigger than the hiss leaves anyway (3 to 5 dB over it, where the look back asks for 9). The strum is then placed on its next string, 20 ms late in the synthesized strums of `src/rhythm/rhythm.test.ts`: 3 strums of 60. Before the look back it was 8 of 60, the up strums through an amp among them.
- **The look back goes one string back.** It looks 30 ms back from the start the trigger and the picker placed. A slow strum placed on its third string, with its strings 25 ms apart, would be moved to its second.

## Drawing in time with what's heard

**Sounds play on the audio clock.** The metronome's clicks and the Chords countdown's ticks are all scheduled on it, so they play on time to the sample.

**What's drawn follows the sounds.** `eachFrame` in `src/common/audio/sync.ts` is the app's one animation loop. Each frame is drawn for the sound heard halfway through that frame's time on screen. To work that out it uses:

- the output's own timestamp (`getOutputTimestamp`), which allows for the output latency
- the screen's refresh rate, measured from the frames

The result:

- A count-in's number changes on the refresh nearest its click, within half a refresh of it. That is 4 ms at 120 Hz and 8 ms at 60 Hz.
- A note lights up as due on its own click, not halfway to it.
- The lane and the bars move with the beat as it's heard.

**The limit.** The loop can only go by what the browser reports. Bluetooth headphones can report their delay tens of milliseconds off, and an external screen or TV adds a delay of its own.

## Taking the app's own sounds out of what's heard

### The problem

Through speakers, the mic hears the app's clicks and cues along with the guitar.

- **The cues** are pitched out of the detectors' way.
- **The metronome's click** isn't. It's a short tick, right where a pick's attack is listened for.

| The click (`clickSound` in `src/rhythm/metronome.ts`) | |
| --- | --- |
| Made of | The knock of a strike, and two notes |
| A beat | 1.6 and 4.4 kHz |
| A bar's first beat | 2.4 and 6.6 kHz |
| Length | Gone in 40 ms |
| Loudness | Both clicks peak at 0.9 of full scale, as the loudest cue does, and are played at the cues' level. By [ITU-R BS.1770](https://www.itu.int/rec/R-REC-BS.1770) a click is 10 to 11 dB quieter than the countdown's tick: it rings for 6 ms, where the tick is held for 30. |

So `EchoCanceller` in `src/common/audio/echo.ts` takes the app's sounds out of the audio before anything listens to it.

### One way to play a sound

Every sound the app makes is played by `play` in `src/common/audio/audio.svelte.ts`. The clicks, ticks and cues are all rendered to samples first. `play` plays the samples from a buffer on the audio clock, and tells the canceller what was played, when and how loud.

### Learning the echo

The mic never hears a sound as it was played. The speakers, the room and the mic reshape it, and it arrives late by an amount the browser only roughly knows. So the canceller learns what the mic hears of each sound, its **echo**, from the mic itself.

1. **Find it.** The first time a sound is played, the canceller finds it in the audio by the sound as played. It keeps what the mic heard there as the echo.
2. **Subtract it.** Each time the sound is played again, the echo is subtracted where it's expected, as it arrives. Once all of it is in, the echo is lined up with what was heard, to a fraction of a sample and in loudness, and subtracted as heard.
3. **Follow the drift.** The delay drifts when the mic and the speakers keep their own clocks. Heard on its own, a sound is where it's found. Under the guitar it isn't searched for, because the best match there may be the guitar. It's nudged the way its own slope says it's off, and nudged less the more the guitar has been in its way.
4. **Learn only from clear hearings.** An echo is learned only from a hearing it explains all but 5% of. So a note played over a click isn't learned as part of the click. A count-in's clicks, heard on their own, are what teach it.
5. **Forget what's gone.** An echo that isn't where it's expected two times running is forgotten. That happens when headphones are plugged in. With headphones on from the start, nothing is found, nothing is learned, and the audio is left as it was.

**Counting samples.** The canceller has to know which sample each sound falls on, and the audio clock alone can be a block off. So the listener counts the audio sample by sample from frame to frame, by where two frames overlap (`samplesOn` in `src/common/audio/listener.ts`). If some audio is missed, the echoes are learned afresh from the sounds still to come.

Some browsers hand the same audio back a little changed each time a page reads it, so that a page can't tell one machine from another by its audio. Two frames then share no sample exactly. So where nothing matches exactly, the listener takes the closest of the places a whole number of audio blocks from where the clock puts the overlap, as long as it's close. Without that, every frame would look like missed audio, and the echoes would be forgotten 25 times a second.

### How well it works

**In a real browser.** An end-to-end test feeds everything the app plays back into its microphone 60 ms later, in Chromium. Each click of a Drills run is found 82 ms after it's played. What was kept of the first explains all of every later one, and the delay is steady to a hundredth of a sample.

**In the unit tests.** A synthesized guitar plays a note on every click and between, and the click comes back through a simulated room. Nothing has been measured yet with a real guitar in a real room.

| The click heard back | Taken out |
| --- | --- |
| The app's click, as loud as the pick | 21 dB |
| The app's click, three times as loud | 29 dB |
| The app's click, the clocks drifting apart by 20 parts per million | 22 dB |
| The app's click, the clocks drifting apart by 100 parts per million | 21 dB |
| The app's click, 40% of the room's reflections moved once the playing starts | 17 dB |
| A pure tone at 7 or 8.4 kHz (the cues are pure tones too) | 23 dB |
| A pure tone, the clocks drifting apart by 100 parts per million | 23 dB |

**What that's worth to the timers.**

| Case | Click left in | Click taken out |
| --- | --- | --- |
| Note timing. The click is three times as loud as the pick, and the player is 40 ms behind it. | Median error 15 ms. The timer times the click. | Median error 0 ms |
| Rhythm. The click is as loud as the pick's attack, and each strum is 20 to 40 ms behind a click. | Each strum is timed at least 15 ms early | Each strum is timed within 12 ms |

### What it doesn't do

- **A note over the count-in's first click.** A sound is learned from the first time it's heard on its own. The accent click sounds once in a count-in. A note played over that click leaves the accent in until it's next heard on its own. The other click is still taken out.
- **A click that arrives very late.** A sound is looked for up to 0.25 s after it's played, or from 30 ms before to 120 ms after the delay the browser reports. Some Bluetooth speakers are later than that. The sound then isn't found, and nothing is taken out.
- **The notes the lessons play** (`src/common/audio/notes.ts`) don't go through it.

A click left in, for either of the first two reasons, can be taken for the pick. A strum or a note played just after it is then timed to the click.

With headphones on no click comes back, and there's nothing to take out.

### Checking it yourself

In dev (`npm run dev`), the console has two helpers for the canceller:

- `helioEchoes()` lists how each sound in the log was heard: how much of the audio its echo explained, the delay, the drift, and how much the guitar has been in its way.
- `helioDiagnose()` downloads a report and a capture of what the canceller was given, and prints a summary. One capture from a machine where the canceller fails shows why each sound was or wasn't taken out, and replays offline.

**Capture a problem.**

1. Reload the page.
2. Start a run within a few seconds, and play.
3. Run `helioDiagnose()` in the console before 30 seconds have passed since the reload.

The capture then holds everything the canceller was given, and a replay hears it as the app did. A later capture holds the last 30 seconds only, and a replay of it starts afresh where it starts. Chrome may ask to allow the second download.

**The report**, `helio-diagnosis-<time>.json`, holds:

- Where it ran: the user agent, the platform, the environment and the time.
- The audio context: its sample rate, base and output latency, state, current time, output device (`sinkId`), output timestamp, and Chrome's playback stats.
- The microphone: whether it's on, and, as it is or as it was when it last started or stopped, the track's label, `getSettings()`, `getConstraints()` and `getCapabilities()`, the input latency handed to the canceller and whether it came from the track or is the default, the analyser's frame size, and each device listed (kind and label).
- The canceller: its tuning constants, the delay it's told to expect and its parts, the drift, its counts, and what it knows of each sound (whether an echo is learned, its hearings, delay, loudness, noise, how much of it has been where expected, and the times it was missing).
- A log of the last 1000 things that happened, on the audio clock. It has each sound played, and each search for a sound not yet heard, found or not, with the numbers that decided it. It has each hearing, each echo forgotten, and each reset. It also has the microphone starting and stopping, the context's state, underruns, gaps in the audio, frames that slipped, frames the browser changed in the reading, and changes to the delay the canceller is told to expect.
- How the frames came: how many were cleaned, how far apart on average and at most, how long each is, how many left a gap in the audio, how many slipped, and how many matched the audio before them but for what the browser changed in the reading (and by how much at most, as a share of the audio's energy).
- The capture's layout: its sample rate, the sample on the audio clock it starts at, what each channel holds, where gaps were filled with silence, whether it holds every frame, and every sound, frame and reset the canceller was given over it. A frame that slipped is kept whole, since it can't be cut from the audio as heard.

**The capture**, `helio-capture-<time>.wav`, is the last 30 seconds the canceller was given, in 32-bit floats so that a quiet echo isn't lost. Any audio editor opens it.

| Channel | What it holds |
| --- | --- |
| 1 | The microphone as heard, before the canceller. Frames overlap, so each one's new samples are placed by its end on the audio clock. |
| 2 | The same, once the canceller has taken the app's sounds out. Each sample is as the canceller left it the first time it was given. |
| 3 | The app's sounds as played, where they were played. |

**Read the log.** A sound that was never taken out leaves one of these in the log:

| Entry | What it means |
| --- | --- |
| `searched` with `found: false` | The sound as played explained too little of the audio where it was looked for (`explained` against `needed`), or the best match didn't stand out from the rest of the search (`standsOut` against `mustStandOut`). `window` is where it was looked for, in seconds after it was played, and `delay` is where the best match was. |
| `late` | No frame came in time to look for it: by the time one held all of where it may start, that start had left the frame. |
| `unseen` | It was found, but no frame held all of its echo at once. The frames came too far apart. |
| `forgotten` | It was expected, and missing twice running. |

A `slipped` entry is worth a look too. It marks a frame that doesn't match the audio before it where the two overlap, so the count of samples has slipped. The canceller then places each sound in that frame off by the slip. It can happen where the microphone hears exact silence, as a muted input or one looped back from the output gives. In silence the listener counts by the audio clock instead of by the audio, and the clock can be a block off. A real microphone in a room is never that quiet, and the end-to-end tests give theirs a room's hiss for the same reason.

A `changed` entry marks the first of a run of frames that all but match the audio before them: the browser changes the audio a little each time it's read. `share` is how much of the audio's energy the two differ by. That alone is harmless, and the frames are still counted by the audio. If the log is full of `reset` entries as well, one every frame, the frames aren't being joined, and nothing the canceller learns lasts.

**Replay a capture.** Run:

```bash
npm run replay -- helio-diagnosis-<time>.json helio-capture-<time>.wav
```

It gives a fresh canceller the same sounds, frames and resets in the same order (`src/common/audio/replay.ts`), with the canceller as the code has it now. It prints a table of what the app and the replay made of each sound, and says whether the replay heard every sound as the app did. Use it to try a change to the canceller on the audio it failed on.

**Privacy and cost.** Nothing is sent anywhere. The diagnostics are on in dev only, under the `audioDiagnostics` flag. With the flag off, nothing is recorded: the canceller's and the microphone's hooks stay empty, and the canceller runs as fast as without them. With it on, everything is kept in memory in fixed amounts: 30 seconds of audio, what the canceller was given over it, and 1000 log entries. It is written only when you run `helioDiagnose()`, as two downloads to your own machine.
