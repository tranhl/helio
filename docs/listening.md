# How Helio hears what you play

How the app works out which chord you played, what was wrong with it, and when you strummed it. Timing against a click is covered in [How Helio keeps time](timing.md).

- [The pipeline at a glance](#the-pipeline-at-a-glance)
- [Which chord](#which-chord)
- [String by string](#string-by-string)
- [What the sound can't tell](#what-the-sound-cant-tell)
- [Spotting strums](#spotting-strums)
- [Counting a chord as played](#counting-a-chord-as-played)
- [Distortion](#distortion)
- [Buzz detection](#buzz-detection)
- [The tuner](#the-tuner)

## The pipeline at a glance

Every 40 ms the app analyses a new frame of microphone audio.

| Step | What happens | Where |
| --- | --- | --- |
| 1 | The latest ~0.34 s of audio goes through an FFT | `src/common/audio/fft.ts` |
| 2 | Spectral peaks from 70 Hz to 1.4 kHz are folded into a 12-note **chroma** vector | `src/common/audio/chroma.ts` |
| 3 | The chroma is matched against a template of every chord | `src/common/audio/chroma.ts` |
| 4 | Each string is listened for at the harmonics only it can make | `src/common/audio/string-ear.ts` |
| 5 | The same peaks, kept note by note, are checked for anything the chord shouldn't have | `src/common/audio/chroma.ts` |
| 6 | The newest 40 ms is compared with the 40 ms before it, to spot a strum | `OnsetDetector` in `src/common/audio/listener.ts` |
| 7 | The chord on screen counts once a fresh strum of it has matched for long enough | `src/trainer/attempt.ts` |

## Which chord

**Chroma.** Spectral peaks between 70 Hz and 1.4 kHz are folded into twelve notes, with octaves added together. The guitar's tuning offset is estimated from the peaks first, so a guitar that is slightly sharp or flat still reads correctly. The sound cues sit above 1.4 kHz, so they are never counted as notes.

**Templates.** Each chord's template is built from its exact voicing, plus the harmonics of each string. Every chord the app knows is a template, open and barre alike: 174 in all.

**Matching.** The chord on screen counts as played when it matches well and no other chord matches clearly better.

Another voicing of the same chord doesn't count as another chord. The open G and the barre G make the same notes in other octaves, and chroma folds octaves together. Which voicing was played is a question for the strings.

## String by string

Chroma folds octaves together, so a chord with a string left out, or an extra string ringing, can still match. So the voicing is checked string by string too.

| Check | What the app says |
| --- | --- |
| Every string that makes a sound of its own must be ringing. | *Almost: the A string isn't sounding* |
| Every muted string must stay quiet. Its own note and its harmonics must not ring like a struck string's. | *Almost: mute the low E string* |
| No note the chord can't make, harmonics included, may ring. | *Almost: a stray F is ringing* |

The last two checks use the same peaks, kept note by note from C2 to C7. The third catches a finger on the wrong fret, and a different chord that shares the same notes.

### Is every string ringing?

A string rings at its own note and at its harmonics: twice, three times, four times its frequency and so on. In a chord, most of those fall on another string's. The ones that don't are the string's **own partials**. Sound there can only come from that string. In an Em, the low E's note and its fifth harmonic are its own, and the rest belong to the strings above it as well.

**Why the note alone isn't enough.** The app used to look only for each string's own note. A guitar's body resonates at around 100 and 200 Hz, and it takes the energy out of any note near those within a third of a second. The G string plays a note from 196 to 220 Hz in all eight beginner chords. So its note was often gone while the string rang on, and the app said the G string wasn't sounding.

**How it's done now.** `src/common/audio/partials.ts` works out each string's own partials. `StringEar` in `src/common/audio/string-ear.ts` weighs the evidence:

1. It reads how loud each own partial is, against the loudest sound in the frame. A partial counts only if it stands out from the quiet around it.
2. Each level is worth a number of points: positive if it's likelier from a string that rings, negative if it's likelier from a silent one. The points are logarithms of how much likelier, so they can be added up.
3. A string's points are added up, and smoothed over the last few frames.

Faint partials from the fourth harmonic up can add only a little. An amp driven even slightly makes sounds up there that no string did.

**When it isn't sure.** A string can be ringing, silent, or in doubt. The chord counts once every string is surely ringing. The app says a string isn't sounding only once it surely isn't. In between it keeps listening, and after a second it says so: *Can't tell if the G string rings: strum again*. In Rhythm, a bar where a string was only ever in doubt counts as clean.

**When it starts.** A deadened string still sounds for a moment as it's struck. So a frame counts only once the audio in it begins after the strike, about 0.4 s after the strum. Strums closer together than 0.65 s leave no time for that, so a run of them is heard as one.

**Where the points come from.** They were learned from 20,000 synthesized strums in which every string is known to ring or not, on guitars, mics and rooms picked at random. `npm run fuzz:learn` learns them again.

**Where the method comes from.** Listening for a known chord's notes at their own harmonics is *score-informed* transcription ([Ewert, Wang, Müller and Sandler, 2016](https://archives.ismir.net/ismir2016/paper/000123.pdf)). Adding up a note's harmonics to decide whether it's there is *harmonic summation* ([Klapuri, 2006](https://archives.ismir.net/ismir2006/paper/000125.pdf)). Adding up logarithms of likelihood is a naive Bayes classifier.

On a distorted tone the amp makes partials that no string did, so there each string's own note is still all that's looked for.

### Is anything ringing that shouldn't?

**Muted strings on an acoustic.** An acoustic rings at a muted string's notes even when nobody strikes it. Its body booms as the strum lands, around A2, the A string's note. The boom has no harmonics, and it fades fast. An open string left out of the chord rings along in sympathy, faintly, at its harmonics. A struck string rings at its own note and its harmonics, nearly as loud as the strings played. So the second check looks for that:

- A harmonic counts once it is louder than a string ringing in sympathy makes it.
- The A string's own note counts once it is louder than the boom is after the strum has landed.
- When the chord makes a string's harmonics itself, its own note is all there is to go by. Then that note counts as soon as it is there at all, so that a struck string is still heard through a thin mic.

A muted string's notes never count as stray notes. Its own check judges them.

Leftover notes of the previous chord count as stray, so lift the old fingers as you change.

### Strictness

**Strictness** (in Settings) sets how close a match must be, how sure the app must be that a string is sounding, and how loud one must be to count as ringing when it shouldn't.

| Setting | What it does |
| --- | --- |
| Lenient | Doesn't check for missing strings. Lets quieter extra and stray notes through. |
| Normal | Rejects a missing string, an extra open string and a stray note. |
| Strict | Tightens all three. |

## What the sound can't tell

Some things can't be told apart by ear, and the app doesn't pretend to.

**A string an octave above another string in the chord.** Every harmonic of the upper string is one of the lower string's too, so it can't be checked as missing. G's top G over its bass G is one.

**G and Gmaj7.** They differ only on the top string: G4 against F♯4. Each is a harmonic of the other chord, so the two can be mistaken for each other.

**The E shape's maj7 with the high e a fret low.** That note is the chord's own seventh, an octave above the one on the D string. Nothing rings that the chord doesn't make, and the high e can't be checked as missing, so it counts as right.

**Some barre chords and another voicing.** These pairs make the same notes, apart from notes an octave above ones both play, which are harmonics. Each counts as the other.

| This voicing | Sounds the same as |
| --- | --- |
| The open A chords: A, Am, A7, Am7, Amaj7, Asus4 | The E shape at fret 5 |
| The open D chords | The A shape at fret 5, or the E shape at fret 10 |
| The A shape at frets 1 to 7 | The E shape five frets higher |

**Open F and Fmaj7, on Lenient.** They are the top four strings of the E shape at fret 1. Lenient doesn't check for missing strings, so there they count as it too.

**The A string on Dsus2 and Fmaj7.** These chords make the open A string's harmonics themselves, so only its own note tells whether it rings. An acoustic's body booms on that note. So on an acoustic these two chords count only once the boom has faded out, nearly a second after the strum.

**An open A string on Dm, Dm7 and F, through a thin mic.** The top F of these chords sits a semitone above the A string's third harmonic and hides it. A mic with little low end leaves the A string's own note quiet. So once the chord has rung for over a second, a struck A string sounds no louder than the body's boom, and it can pass.

## Spotting strums

Each frame compares the spectrum of the newest ~40 ms of audio with the 40 ms before it. When a large share of the newest sound is new, that is a strum. The measure is called spectral flux.

Spectral flux catches a soft strum over a chord that is still ringing. A jump in level would miss it.

A frame only says a strum fell somewhere in 40 ms. Rhythm and the exercises need it closer, so they [pin the strum down to a few milliseconds](timing.md#timing-a-strum).

## Counting a chord as played

`src/trainer/attempt.ts` listens for the chord on screen, and only for a fresh strum of it.

The problem is the previous chord. Ringing on, it can sound a lot like the next one: Dm with a finger lifting off is nearly D. So the rules are:

- **Matching frames count only once they are mostly made of a fresh strum.** A fresh strum is one that came at least 0.2 s after the chord appeared.
- **Strums in the first 0.2 s are ignored.** Nobody changes chord that fast. Ignoring them also keeps the sound cue, and fingers leaving the strings, from counting.
- **If a strum is missed,** sound clearly louder than the previous chord also counts as fresh.
- **The chord counts as played** once it has matched for 3 frames in a row, every string surely ringing. That is usually about half a second after the strum, because [a string is judged only once the strike is over](#is-every-string-ringing). On Lenient, which doesn't check for missing strings, it's a quarter of a second: a strum takes a moment to reach the top strings, and a wrong note there isn't heard in the first frames.

Until the chord is strummed, the live indicator shows *Listening…*.

**Timing the change.** The change is timed from the strum that started the matching frames, so waiting to be sure of a string doesn't make it slower. If no strum was picked up close enough, it is timed from when the chord began to fill the analysis window.

**The grace period.** Recognition lags the strum by about half a second. So in Challenge mode the app keeps listening for 0.65 s after the clock reaches zero. A chord strummed in time still counts. A chord strummed after the clock reached zero scores as *slow*.

## Distortion

An overdriven amp is a nonlinearity. Every pair of partials in the chord mixes into new ones at their sum and difference (intermodulation). That's why distorted thirds sound muddy, and why the stray-note check fails on a distorted chord played right.

The research on the problem is too heavy for a browser, or untested on distortion: neural distortion removal, and instrument-agnostic transcription such as Basic Pitch. But the app has an advantage. It always knows which chord should be playing.

### Judging a distorted chord

`distortionNotes` in `src/common/audio/chroma.ts` predicts the notes distortion makes of the voicing on screen: the sums and differences of the first three harmonics of each note. Those notes are left out of the stray-note and muted-string checks.

Distortion also squashes the dynamics, so on a distorted tone a smaller rise counts as a strum.

### Measuring how distorted the guitar is

`src/tone/distortion.ts` measures the share of the note spectrum that sits in the notes distortion would make of the chord. It looks at frames where the chord is recognised, over the last couple of seconds.

The measure has to avoid two mistakes.

**Taking something else for distortion.** Other things put sound where the chord has no notes:

- an acoustic's body booming as each strum lands (its resonances are around 110 and 200 Hz)
- an open string left out of the chord, ringing along
- a wrong note

Frames where those are louder than distortion's own notes are skipped. So a clean acoustic never reads as distorted.

**Taking a wrong note for distortion.** A wrong note can be one of the notes distortion would make. A string a fret off often is. But distortion spreads over many of those notes at once, and a wrong note puts all its sound into one note and its overtones. When one note holds nearly all of it, only the rest counts.

What the app does with the measure is in the guide, under [Guitar tone](guide.md#guitar-tone).

## Buzz detection

A buzzing string slaps against the fret wire and makes a broadband rasp. A clean chord has very little energy above a few kHz. `src/common/audio/buzz.ts` measures that rasp.

### The measure

1. Each frame looks at only the newest ~43 ms of audio. A longer window would average away the rasp in one moment.
2. It takes the 25th-percentile power between 2.5 and 7 kHz. The percentile, unlike the peak, ignores clicks and single high harmonics.
3. It subtracts the room's noise floor, learned while you're silent.
4. It expresses the result in dB relative to the chord's fundamentals (70 Hz to 1.4 kHz). The value therefore doesn't change with how hard you strum.

Once the chord matches, the chord only counts when the median of the last few readings is under the line. So you can press harder to fix a buzz without strumming again, and the change is still timed from the strum.

### The line is learned from your playing

Guitars and mics differ a lot in brightness, so no fixed line works.

- The app records the buzz level of correctly played chords.
- The detector sets its line a margin above the typical clean level, and never lets the line drop below a floor.
- Until it has heard 5 correct chords, it only flags obvious buzz.
- **Sensitivity** (Relaxed, Normal or Picky) sets the margin.
- **Re-learn clean sound** starts over. Use it after changing guitar, strings or mic.

### What it needs

A mic that captures up to about 7 kHz. Bluetooth headset mics usually don't, so use the laptop's built-in mic or a USB mic. On a mic that doesn't, chords are still judged, but not for buzz.

## The tuner

`src/common/audio/pitch.ts` finds the pitch with YIN (de Cheveigné & Kawahara): the shortest lag at which the waveform nearly repeats.

**Why YIN.** It measures the period of the whole waveform. So a low string still reads at its true pitch on a mic that barely picks up its fundamental, and a strong second harmonic doesn't make the reading jump an octave.

**Why the reading is refined.** A real string is slightly stiff, so its upper harmonics run a little sharp. While they're loud, just after the pluck, they would pull the reading several cents sharp. So the first estimate is refined on a copy of the audio low-passed to the lowest two or three harmonics.

**How often.** Each reading uses about 60 ms of audio, 25 times a second.

**Smoothing.** `src/tuner/tuner.ts` averages the last third of a second, and ignores a jump until three readings in a row agree with it. It also picks the target string.
