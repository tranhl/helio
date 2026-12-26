# Using Helio

What each view does and how to read what it tells you. For what happens underneath, see [How Helio hears what you play](listening.md) and [How Helio keeps time](timing.md).

- [Getting started](#getting-started)
- [Chords](#chords)
- [Rhythm](#rhythm)
- [Learn](#learn)
- [Today](#today)
- [Drills](#drills)
- [Tuner](#tuner)
- [Light or dark](#light-or-dark)
- [Settings](#settings)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Your data](#your-data)

## Getting started

### The intro

A first visit opens a short intro instead of a permission prompt. The intro does four things:

1. It explains the views and how the app listens.
2. It says why the app needs the microphone, and turns the microphone on only when you press the button.
3. It checks that it hears a strum. While it does, it shows the same microphone controls as Settings: input, level meter, noise gate and **Calibrate**.
4. It asks whether the guitar is acoustic, clean electric or distorted.

Skip the intro with `Escape` or **Skip intro**. You can see it again from Settings. Anyone who used the app before the intro existed doesn't see it.

### The microphone

The views share one microphone. The sound is analysed on your device, and is never recorded or uploaded.

| When | What happens |
| --- | --- |
| You come back and the browser already allows the microphone | It turns on by itself. |
| The browser would ask again | Nothing pops up as the page loads. The microphone turns on when you press **Start**, or the button in Settings or the Tuner. |
| You refuse permission | A **Try again** button appears on the stage, in Settings and in the Tuner. |
| You're elsewhere: another window has focus, another tab or app, the screen locked | The app lets the microphone go, so the browser and the phone stop showing it in use. A run in progress stops. The microphone comes back when you return, if the browser still allows it. |
| The badge says *Paused* | Click anywhere. Browsers only start audio after a click or key press. |

A red dot on the Settings button means the microphone is off.

Tip: press **Calibrate** (in Settings or the intro) while the room is quiet. It sets the noise gate.

## Chords

The stage shows a chord and its chart. Play the chord, and the next one comes up at once.

### The two modes

| | Challenge | Practice |
| --- | --- | --- |
| Time per chord | 1 to 10 s. − and + move it by half a second, or type a number, to a tenth of a second. The clock counts down. | No limit. A clock counts up. |
| A chord you don't play | When time runs out it is marked wrong (with what it sounded like) or "nothing heard", and the run moves on. | It waits until you play it. `→` or **Skip** moves on. |
| Order | Shuffled, or in the order you selected the chords | The slowest chords come up most. See [Practice order](#practice-order) |

In Challenge mode, the bar under the clock shrinks and turns red in the last quarter. Shuffled means each chord comes once per round, and never twice in a row. The order you selected is handy for a fixed progression.

### A run

- A run is 8, 16, 24 or 32 chords, or endless.
- No chord shows until you press **Start** (or `Space`). Between runs the stage shows what the next run will be.
- A 3-second countdown gives you time to get your hand in place. Strum the first chord once the countdown ends.
- The stage shows how far through the run you are.
- A run stops by itself after its last chord.

Every tool counts in the same way. The seconds or clicks left show as a number on the Start button, and the bar along the foot of the stage drains to nothing. Each number shows as its tick or click is heard (see [Drawing in time with what's heard](timing.md#drawing-in-time-with-whats-heard)).

On a phone or a tablet, in Chords, Rhythm and Drills, **Start** scrolls the stage into view when part of it is off screen. On a phone on its side, or a small phone, each stage is one screen tall, and the chord or the neck takes the room there is. How a run went scrolls inside the stage, so **Start** stays on screen.

On a phone or a tablet the cards come one under the other. In Chords the chords to pick from come right under the run's options: the stage, the options, the **Chords** and **Barre chords** cards, **This run**, then History. Drills does the same with its panels.

When a run ends, the stage shows how it went at a glance:

- accuracy
- average change time, and whether it beat your last run
- best streak
- a bar for each chord's change time, slowest first, with its mark

### Results

| Mark | Meaning |
| --- | --- |
| A check | Right, in time |
| A clock, *too slow* | Right, but after the time ran out |
| A cross | Wrong chord |
| *nothing heard* | No strum in time |
| *skipped* | Skipped, in Practice mode |
| A zigzag, *buzzing* | The right chord, but with fret buzz |

Only a check counts towards accuracy and streaks.

### Change time

Every chord you play is timed from when it appeared to the strum that played it. The time the app takes to recognise the chord doesn't count against you.

- The score card shows the average. So do each run, each chord and the history chart.
- In Challenge mode, a chord whose time runs out (wrong, nothing heard or buzzing) counts as the whole time limit. That is the least it would have taken, so misses can't make the average look faster. The run results say so when it happens.
- A skip in Practice mode adds nothing to the average.

### Which chords

**Open chords.** There are 30, with finger numbers and highlighted root notes: major, minor, 7, m7, maj7, sus2, sus4 and add9. The presets are Beginner 8, CAGED, G – C – D – Em, 7ths and All.

**Barre chords.** The **Barre chords** card adds them to a run, beside the open chords picked in the Chords card or instead of them. You pick three things, and the app makes every chord that matches, up to 144.

| Pick | Choices |
| --- | --- |
| Shape | The **E shape**, with its root on the low E string. The **A shape**, with its root on the A string. |
| Quality | Major, minor, 7, m7, maj7, sus4 |
| Fret the barre lies across | 1 to 12 |

How a barre chord is shown and judged:

- On the stage it shows its name, where it is played (*E shape, fret 3*) and its chart. Up the neck, the chart names its top fret.
- Everywhere else it is named with its place, *G (E shape, fret 3)*, so it isn't taken for the open G.
- Only that voicing counts. An open G played for it is heard as a stray B ringing.
- History and Practice's order keep each barre chord apart from the open chord of the same name.

### On the stage

- **Start / Stop** sits under the chord. What the run will be is shown there before you start. On a phone on its side, **Start / Stop** sits at the top right instead, with the clock and the live feedback under it.
- **Live feedback.** An indicator shows whether what you're playing right now matches.
- **Next chord.** The next chord waits, faded, to the right of the current one. At each change the chords slide along like a carousel. **Show → Next** turns it off.
- **Hide the chart** with `H` or **Show → Chart**, to practise from chord names only.
- **Controls.** The bar under the stage holds the mode, the chords per run and what to show (chart, next chord). In Challenge mode it also holds the time per chord and the order.
- **Side panels.** Click the title of the Chords or Barre chords card to fold it away to its title and count. The cards stay as you left them. Drills' **Spider walk** and **Scale** panels fold the same way.

### History

Every run you finish or stop is saved in this browser, together with your settings. The History card shows:

- totals
- a chart of the average change time for recent runs
- a table of recent runs: when, how many chords, the mode, the average change and the accuracy, with a chord-by-chord strip for each
- each chord's change time lately, slowest first, and where it stands: needs work, learning or solid. A chord that's slow for you isn't solid, even if you always get it right.

**Legend**, beside **Export**, says what each colour in the run strips and on the chords means. **Export** downloads everything the app keeps, the Rhythm and Drills runs included, as JSON. **Clear** deletes the Chords runs and chord progress. It keeps your settings and your Rhythm and Drills runs.

### Practice order

Practice brings up the chords you're slowest at most often (`src/trainer/history/lately.ts`).

**How slow a chord is.** Its change time is the middle one of your last five on that chord, in Practice and Challenge alike. So one long pause doesn't make a chord slow, and a chord you've sped up on stops coming up so much after a few quick changes.

**How often it comes up.** A chord's chance is its change time squared. A chord that takes you twice as long as another comes up four times as often, and one that takes three times as long, nine times. Never getting the same chord twice in a row evens that out a little: with eight chords, two that take three times as long get about half the run between them.

- A chord you missed or skipped last time counts as twice as slow, until you play it.
- A chord you've never played counts as slow as your slowest, so it soon gets a time.
- The last chord never comes up again straight away, nor do the last two when you're practising five chords or more.
- Your quick chords still turn up, most of them in every run of 32.

Practice goes by your saved runs, so it knows your slow chords from the first one. Under **Chords** in History they're listed in the same order, slowest first.

## Rhythm

Strum a chord progression to a metronome, one chord a bar. `#rhythm` opens the view directly.

### Set up a run

| Setting | Choices |
| --- | --- |
| Progression | G–D–Em–C, a 12-bar blues and others |
| Strumming pattern | Whole notes, quarter notes, eighth notes, D · DU · UDU, D · D · DU · D |
| Tempo | 40 to 140 bpm. − and + move it by 5, or type a number. |
| Times through | How many times to play the progression |

Under **Make it your own**, beside the stage, you can:

- change the chord of any bar
- add bars (up to 16) or take them out
- write a pattern in eighths or sixteenths: tap each slot through down, up and rest

A preset you change becomes *Custom*. Choosing *Custom* again after trying a preset brings yours back.

### Play it

A metronome counts in one bar, counting down as the Chords view does. Then you play.

Every strum is timed against its slot in the pattern. The lane under the chord lights each one. **Legend**, at the stage's top right, says what the colours mean, in the lane and in the results:

| Colour | The strum was |
| --- | --- |
| Green | Within 30 ms |
| Blue | Within 60 ms |
| Amber | Early or late |
| Red | Missed |

Every bar's chord is also checked string by string, as in the Chords view.

The app hears when you strum but not which way. The up and down arrows are a guide.

### Results

- the share of strums on the beat
- clean bars
- whether you lean ahead of or behind the beat, and how steady you are
- each bar with what went wrong (*stray C♯ ringing*, *the B string not sounding*)

### Rhythm history

Every run that shows a result is saved in this browser: a run played to the end, and a run stopped after at least one bar. The History card, under the controls, shows:

- the number of runs and the time practised
- the share of strums on the beat, and of clean bars, over the last 10 runs
- a chart of the strums on the beat in recent runs
- the last 8 runs, each with its progression, pattern and tempo, and a dot for every strum in the legend's colours

Hover a dot, or tap it on a touch screen, to see its bar, its chord and how far off the strum was. **Legend**, beside **Export**, says what the colours mean.

**Export** downloads everything the app keeps, the Chords history and the Drills runs included, as JSON. **Clear** deletes the Rhythm runs only.

### The click

The click is a short, dry, woody tick, like a studio click track's. It's higher on each bar's first beat.

It is played as loud as a tick that short goes, and **Volume** in Settings moves it with the sound cues. It is still quieter than a cue: a cue is a held tone, and a sound that brief is only as loud as the energy in it.

Through speakers, the click is taken out of what the mic hears before strums are timed (see [Taking the app's own sounds out of what's heard](timing.md#taking-the-apps-own-sounds-out-of-whats-heard)). Its notes are above where the chord detector listens.

## Learn

Lessons that listen as you play, on two paths.

| Path | Address |
| --- | --- |
| Barre chords | `#learn` |
| The major scale | `#learn/major-scale` |

On a path, the first lesson not yet done stands out. Progress is kept in this browser.

Every lesson has two things:

- **All lessons**, at the top, leads back to the path.
- A bar floats at the foot of the lesson. It shows that the app is listening, how loud, and what it heard and where (*Heard G*, *E shape, fret 3*), or which string isn't ringing. It also leads back or on to each part.

### The barre chords path

| # | Lesson | What you do | Done when |
| --- | --- | --- | --- |
| 0 | [How barre chords work](#lesson-0-how-barre-chords-work) | Play the open E, then slide the shape up the neck | You finish the last part |
| 1 | [Notes on two strings](#lesson-1-notes-on-two-strings) | Find notes on the low E and A strings, against the clock | All 24 notes are solid |
| 2 | [The two shapes](#lesson-2-the-two-shapes) | Play the E shape and the A shape in four qualities | All eight are played |
| 3 | [Find it](#lesson-3-find-it) | Play chords from their names alone | You play a clean run |

#### Lesson 0: How barre chords work

`#learn/barre-basics`. The lesson is interactive, in three parts.

1. Play the open E, fingered 2 3 4. Your index finger becomes the nut.
2. Slide the shape up the neck. A chart follows the fret the app hears the shape at. The chart names the chord after the note under your index finger: the root.
3. See the root on two charts that label each string with the note it plays. The lesson sums up every barre chord as two questions: which shape, and where is its root? It answers them for the shape where you last played or picked it.

Finishing the last part marks the lesson done on the path.

#### Lesson 1: Notes on two strings

`#learn/two-strings`. Drills the notes on the low E and A strings to the 12th fret, where every barre chord's root sits.

- A run is 20 notes. Each is named with its string (*C, on the A string*) and timed, 2 to 8 s. Press **Start** or `Space`.
- You can drill one string or both, and the natural notes or all twelve.
- A wrong note shows on a fretboard of the two strings, with which way to go (*B: that's fret 2. Go one fret higher.*).
- A note not found in time shows where it was.
- A note is **solid** once you find it first time in under 3 seconds, three times running.

Between runs the fretboard maps every note, with the solid ones filled. The path shows how many of the 24 are solid.

The app hears the note as the tuner does, so it can't tell the strings apart. The same pitch on the other string counts.

#### Lesson 2: The two shapes

`#learn/two-shapes`. A board of eight charts: the E shape (root on the low E string) and the A shape (root on the A string), each as a major, minor, 7 and m7 chord.

- Each chart is the chord at its row's fret. − and + move it, or type the fret.
- Every string is labelled by the part it plays: R, 3 or ♭3, 5, ♭7.
- A dashed ring marks where a finger sat in the major shape before minor or 7 moved it.
- The board asks for one shape at a time (*Play this*). Click another shape to pick it.
- The board ticks a shape off when it hears it with the barre at any fret. The row's charts follow to that fret.

The shapes played are kept in this browser.

The sound can't always tell the shapes apart. The E shape at fret 6 and up plays the A shape five frets down with one more root on top, and the strings below make that root as a harmonic. The open A chords are the E shape at fret 5 without it. So the lesson judges this way:

- The shape asked for counts whenever the sound fits it.
- Another shape counts only when the sound fits nothing else.
- The listening bar names both when it can't tell (*E shape, fret 8 or A shape, fret 3*).

#### Lesson 3: Find it

`#learn/find-it`. A run of 10 chord names with no chart, each up for 20 seconds. Play each one as a barre chord in either shape, anywhere on the neck.

- Press **Start** or `Space`.
- You pick the qualities (major, minor, 7, m7) and the roots (natural notes or all twelve).
- If you're stuck, take one hint at a time with the hint button or `H`. *Where's the root?* shows the root on the fretboard of the low E and A strings. *Which shape?* then shows both charts.
- A chord not found in time shows both before the next chord comes up.

The best run played to its end is kept, and shown on the path. A clean run, with every chord found without a hint, finishes the lesson.

### The major scale path

`#learn/major-scale`. The lessons are worked out in G major, until the last one asks for any key. The path teaches the scale as five **boxes**: the notes one hand reaches without moving, one finger per fret. The five boxes, numbered up the neck, cover every fret.

| # | Lesson | What you do |
| --- | --- | --- |
| 0 | What a scale is | Hear do-re-mi, and the steps it's made of, on one string |
| 1 | The scale under one hand | Build a box one note at a time, then slide your hand and find the other four |
| 2 | Box 1 | Play the box up and back down while the app follows every note |
| 3 | Box 2 | The same, one step up the neck |
| 4 | Boxes 3 to 5 | Three more boxes, to the top of the neck |
| 5 | Climb the neck | One long run from the bottom of the neck to the top, moving from each box into the next |
| 6 | Any key | A key and a box number come up. Find the root and play the box. A round is 10 boxes, timed. |

A box played up and back down with no wrong notes is a clean run. Three clean runs learn the box. The path draws the neck in G and fills it in as you learn the boxes. **Legend**, beside it, says what each colour means. A box you've learned also joins [Today's plan](#today).

## Today

A plan for the day's practice, built from what you've learned. `#today` opens it.

### The plan

Pick 10, 20 or 30 minutes. The plan is a list of blocks.

| Block | What you do | Done when |
| --- | --- | --- |
| Tune | Tune up in the Tuner | All six strings are in tune |
| Drills | The spider walk in the [Drills](#drills) view, in the day's finger order, from fret 5 | A walk is played to the end once the block's minutes are up. A scale played in Drills doesn't count. |
| Scale | A scale box you've learned, played in Today. The block appears once you've learned a box. | A run is played to the end once the block's minutes are up |
| Chords | A run in the Chords view | A Chords run is played |
| Rhythm | A run in the Rhythm view | The Rhythm run is played to the end |

Some of it changes from day to day:

- the spider walk's finger order: 1 2 3 4, 1 3 2 4 or 1 4 2 3
- the scale box, and its pattern: up and back down, in threes, in fours or in thirds

### The exercises

**The spider walk** crosses the strings from the low E with the fingers in the day's order. It then bounces off the high e and goes straight back across from the B string, on the same frets, in the same order. So the high e is played once, and every other string twice.

**The scale** is played in Today with a click, from a strip, in eighths. In threes it's played in triplets, three notes to a click, so each group of three starts on a click. Before a run, the line under the strip says how many notes go to each click: *4 clicks count you in, then play two notes to each click*, or *three notes* in triplets. Each note is timed and its pitch checked, as in the Rhythm view. Each note is coloured as it's heard. **Legend**, beside **Start**, explains the colours.

Four clicks count a run in. They count down on the Start button, 4 to 1, and the bar along the block's foot drains as they go.

### The tempo ladder

The scale and the spider walk each climb their own tempo ladder.

| Rule | How it works |
| --- | --- |
| Start | 60 bpm, in eighths. A scale in threes is in triplets. |
| A clean run | Nine notes in ten right, and within 60 ms of the click |
| Two clean runs in a row | Up 4 bpm |
| Two runs in a row that aren't clean | Down 4 bpm |

A run of one kind starts the other's count over. So a clean run and one that isn't, taking turns, leave the tempo where it is.

### Working through the plan

- Every block but the scale opens its own view. A bar at the top says what the block asks for, shows its clock, and leads back to Today.
- A block is done once its goal is met in that view, whether you got there from Today or not.
- You can mark any block done, or skip it and take that back.
- A block done sets off a burst of confetti, and a bigger one when it finishes the day's plan. There's none for a block skipped, or with reduced motion turned on.

Once the block you're on is done or skipped, the plan moves on by itself five seconds later. A countdown shows where you are: the seconds left as a number, and a bar under it draining to nothing. **Go now** doesn't wait, and **Stay here** stays. The plan moves to the next block still to do, opened in Today or in its own view. Once every block is done, it goes back to Today.

### The streak and the grid

**The streak** counts the days you practised anything at all, meaning anything that adds to the grid. It's forgiving:

- A day off between two practice days doesn't break it. Two days off in a row do.
- Today isn't missed until it's over.
- The streak lights up once today counts.

**The activity grid** has a square for each day of the last year, darker the more you finished that day. Each of these is an activity:

- a Chords run
- a Rhythm run played to the end
- a box run in a lesson
- a lesson finished
- an exercise run in Today or Drills
- finishing the day's plan

Hover a square, or tap it, to see what was done and for how long. The first time the grid loads, the Chords runs and lessons finished before it existed fill it in.

## Drills

The spider walk and the scale boxes on their own, with the click, for as long as you like. `#drills` opens it.

### The page

The stage holds the exercise, the spider walk or a scale box, with **Start**: on the neck, written as tab under it, and mapped under that (see [reading the stage](#reading-the-stage)). Under it are the run's settings, then the [tempo ladder](#the-tempo-ladder-in-drills), then how the run went, then the [History](#drills-history) card. Beside them are two panels: **Spider walk**, then **Scale**. On a phone the cards come one under the other: the stage, the run's settings, the two panels, the ladder, **This run** and History.

There's no switch between the two exercises. Press anything in a panel and its exercise goes on the stage: a choice, even the one already picked, **Basic** or **Advanced**, the fret or the key. A row under **Your ladders** does the same. The panel on the stage says *On the stage* in its head, and has a brighter border and a filled square before its name. The other's head says what it would play, such as *1 2 3 4 from fret 5* or *Box 2 in thirds*, and its picks are outlined rather than filled. Click a panel's head to fold it away to that line. The panels stay as you left them. During a run the panels and the run's settings can't be changed.

| Run setting | Choices |
| --- | --- |
| Notes to a click | Quarters, eighths or sixteenths, and for a scale in **Threes**, triplets: three notes to a click, so each group of three starts on a click. The walk starts on quarters, the scale on eighths. A scale on triplets goes back to eighths when its pattern leaves Threes. |
| Tempo | 40 to 160 bpm. − and + move it by 4, or type a number. |
| Repeats | How many times through a run plays the exercise, with no stop: 1× to 8×, − and + moving it by one, or typed. See [Repeats](#repeats). |
| Show | **Fingers**: under the neck, the finger that plays each fret. On to start with. See [Reading the neck](#reading-the-neck). |

The first three are the exercise on the stage's. Each exercise keeps its own, and they're kept when you leave. **Fingers** is for both exercises, and you can switch it during a run. The tempo ladder is on to start with. While it's on, **Tempo** says *on the ladder*, because each run can move it.

The line over the neck names the exercise. A walk's has its finger order, then its shape and what changes on the way back, where they aren't the plain walk's, then *up the neck* if the hand moves, then the fret it's walked from: *Spider walk 1 2 3 4 up the neck from fret 5*. The shape has its small drawing before it, and **Reverse** and **Mirror** have their icons, as they do under **Your ladders**. A scale's has its key, its box and its pattern: *G major box 2 in thirds*. Beside the line are the tempo, the note value and how many notes the run has, then, for a run played more than once through, how long it lasts after the count-in, *324 notes 1:21*. **Legend** is at the stage's top right. A line that doesn't fit beside the tempo has the tempo, the note value and the note count under it. On a phone on its side the tempo and notes sit under **Start** instead, so a long name leaves the neck its room.

### The spider walk

| Setting | Choices |
| --- | --- |
| Pattern | **Basic** or **Advanced**. Basic plays the walk on one string in the finger order picked. Advanced opens the [pattern editor](#advanced-a-pattern-of-your-own). |
| Finger order, on Basic | 1 2 3 4, 1 3 2 4 or 1 4 2 3. Any other pattern is set under **Advanced**. |
| Walk | **In place**, the walk as Today plays it, or **Up the neck**. On Basic and Advanced alike. |
| On the way back up | **Reverse**: each group of four is played backwards once the walk turns at the high e, the same notes with the last first. Under **Advanced**, **Mirror** too. On Basic, **Reverse** is alone, since on one string mirroring plays what reversing does. |
| Index finger on | The fret the index finger starts on: any from 1 to 9, with − and + or typed, or 1 to 8 up the neck. It starts on 5. |

Picking a finger order on Basic keeps **Reverse** and **Walk** as they were. Reversed, each order climbs a ladder of its own: only the plain walk's are Today's.

**Up the neck** the hand moves a fret each time it crosses the strings. The walk goes down from the low E to the high e with the index on the fret picked, as it always does. Then it comes back with the whole hand a fret higher, played as on the way back up, then down again a fret higher still, and so on, until it has crossed with the pinky on fret 12. It doesn't come back down the neck. The string at each end is played both times the walk meets it, since the hand has moved between. On one string from fret 5 in 1 2 3 4 with **Reverse** on, each string is played on 5 6 7 8, then 9 8 7 6, 7 8 9 10, 11 10 9 8 and 9 10 11 12: five times across, 120 notes. A shape across strings crosses once each time, not two or three times as in place. From fret 9 the pinky would start on 12, with nowhere to move, so a walk up the neck starts on fret 8 at most: one kept on 9 starts on 8. Each pattern up the neck, from each fret, in each note value, climbs a ladder of its own, and none is Today's, though a walk up the neck finishes Today's Drills block as any spider walk does.

The neck draws every fret the walk plays and one either side, so a walk up the neck from fret 1 shows frets 0 to 13. On a phone held upright it's a window on your hand, seven frets of the stage's width at most. Where the neck is wider than that, it scrolls sideways inside the stage, the page never, and the strings' names stay at its left. It follows your hand by itself, keeping the group being played and the next in sight.

### The scale

| Setting | Choices |
| --- | --- |
| Key | Any of the twelve major keys, G first. It starts on G major. The box moves along the neck with the key: box 1 of G major is played from fret 2, of D major from fret 9. |
| Pattern | **Up and back**, **Threes**, **Fours** or **Thirds**, as in [Today](#the-plan). |
| Box | Each of the major scale's five boxes, with its frets in the key under its number. Every box can be played here, learned or not. |

**Key** and **Pattern** are lists, side by side, each under its name. On a small phone they come one under the other.

The boxes are listed as they lie on the neck in the key picked, the lowest first. A box's number is its fingering, and the fingering is the same in every key: box 1 always has the key's root under the middle finger on the low E string. Changing key slides all five along the neck together, and a box that would start past fret 12 is played an octave lower, twelve frets down, where the notes repeat. So the five keep their order up the neck, 1 2 3 4 5 and round to 1 again, but only G, A♭ and F♯ start it on box 1. In C major the boxes read 4, 5, 1, 2, 3: box 4 on frets 2–6, box 5 on 4–8, box 1 on 7–10, box 2 on 9–13 and box 3 on 12–15.

Under the boxes is the lesson that teaches the box picked. A box you've learned has a check, *Learned in lesson 2*, and **Revisit**, which opens the lesson. One you haven't says *Taught in lesson 3*, with **Go to lesson**.

### Advanced: a pattern of your own

**Pattern**, at the top of the **Spider walk** panel, is on **Basic** or **Advanced**. **Advanced** opens the pattern editor in the panel, and it stays open until you pick **Basic**. While it's open, the order is picked in the editor, so the three order buttons are hidden. **Walk** and **On the way back up** stay under it, with **Mirror** beside **Reverse**. Every change shows on the stage's neck at once.

A pattern has three parts:

| Part | What it is | How to set it |
| --- | --- | --- |
| Shape | The string each finger plays in a group of four notes. Each finger keeps its own fret: the index on the fret picked, the pinky three up. | Pick **One string**, **Two strings**, **Skip a string** or **Diagonal**. Or tap an empty square on the small neck to move that finger to that string. |
| Order | The order the fingers play in. | Pick it from the **Order** list: seven common orders, then your own, then **Custom…**. |
| On the way back up | What changes once the walk turns at the high e. | The switches under the editor. **Reverse**: each group of four is played backwards, the same notes with the last first. **Mirror**: the shape is flipped, each note keeping its string while the fingers run backwards. Each switch has an icon, which marks its ladders under **Your ladders**. |

The small neck has a column for each finger, with its fret over it, and a row for each string of the group, the lowest at the bottom. Each finger's dot is numbered by when it's played. An empty square a finger can move to shows a faint box. A tap on a dot does nothing. The walk starts each group a string higher than the last, from the low E, until the group reaches the high e. Then it comes back a string at a time. In place, a shape that spans three strings, such as **Skip a string**, goes down and back twice, and one that spans four, such as **Diagonal**, three times. So a run is about as long on any shape as on one string. Where the way back plays the same notes as the way down, the walk plays the group at each end once: the top group at the turn, and the low E's each time it comes back to it, as on the way back, before it starts down again from the next string.

With **Reverse** or **Mirror** on, the way back plays the group otherwise, so the walk turns on the group at each end: the top group is played as on the way down, then again as on the way back. Each time the walk comes back to the low E between times down and back, that group is played as on the way back, then again as on the way down. Reversed on one string from fret 5, the high e is played on frets 5 6 7 8, then 8 7 6 5, and the walk is 48 notes, not 44.

To enter an order of your own, pick **Custom…** from the list. The dots empty to dashed rings, and a line under the neck counts the three steps. Tap the finger you play first, then second, then third. The fourth fills itself in. The walk doesn't change until the order is whole, and picking from the list, or `Escape`, stops it. A new order is kept in the list for next time. Its **X** removes it, and if you were playing it, the walk goes back to 1 2 3 4.

On one string, mirroring would make the same walk as reversing, so **Mirror** is off there and can't be turned on. The same goes for any pattern whose strings read the same both ways in the order played. Pick such a pattern while **Mirror** is on, and the editor keeps the walk it plays: **Mirror** goes off, and **Reverse** flips.

**Basic** keeps the pattern set under **Advanced**. If the three order buttons and **Reverse** don't play it, none is pressed and *custom pattern* shows beside **Finger order**. Press one to play it on one string, in that order, with **Reverse** as it was and **Mirror** off.

Today's Drills block always opens Drills on the plain walk in the day's order, once through, whatever you played here last: **Repeats** goes back to 1× for the walk. Only a spider walk finishes it, in place or up the neck: a scale played here while it's under way doesn't.

### Repeats

**Repeats**, in the run's settings, plays the exercise more than once through in one run, so a fast tempo or a lot of notes to a click doesn't end the run in a few seconds. There's one count-in, and the click keeps going through the whole run: each time through follows the last with no gap. At 1× a run is just as it always was. Each exercise keeps its own, kept when you leave, and it can't be changed during a run.

Each time through follows on from the last the way the exercise already turns at its far end:

| Exercise | How the next time through starts | Notes at 1×, 2× and 8× |
| --- | --- | --- |
| The walk in place, where the way back plays each group as the way down does | The low E group ends one time and would start the next. It's played once, as the high e's is at the turn, so the next time starts down from the A string. | 44, 84 and 324, on one string |
| The walk in place, reversed or mirrored | The low E group is played both ways, as the high e's is: back, then down. Reversed, the note at the turn is played twice in a row, as it is at the high e. | 48, 96 and 384, reversed on one string |
| Up the neck | Each time through starts again from the fret picked, down from the low E, with the hand back where it began. Nothing is left out, since the hand has moved. | 120, 240 and 960 from fret 5; 216, 432 and 1728 from fret 1 |
| A scale, up and back | Its lowest note ends one time and would start the next, so it's played once. | 33, 65 and 257, box 1 |
| A scale in threes, fours or thirds | Its lowest note is played both times, as its top note is at the turn, so every group is whole and each time through starts on the click as the first did. | 90, 180 and 720, box 1 in threes |

A run played more than once through climbs the exercise's own ladder, judged over the whole run like any other. **Preview** steps through it once.

### Preview

**Preview**, at the stage's bottom right, in line with **Start**, shows how the exercise on the stage is played before you play it. On a phone held upright **Start** takes the rest of the line, and with the phone on its side **Preview** is at the foot of the column under **Start**. The stage's neck steps through every note of one time through, in the order played, about eight a second, with the note it's on outlined and its group shaded. The tab moves under its line as it does in a run. The stage's heading counts the notes. On a phone or tablet, the stage scrolls into view if it isn't.

Nothing sounds, nothing is listened for, nothing is coloured, and no run is counted. The button reads **Stop** while the preview runs. Press it to end the preview, or change what's played, or start a run. Left alone, the preview ends after the last note. Stopped, or ended, it leaves the tab and the neck on the note it had reached.

### Reading the stage

The stage reads the exercise four ways, one under the other, the spider walk and a scale alike. The walk is read a time across the strings at a time. A scale is read in two halves, its way up from its lowest note to its top note, then its way down. Up and back, the top note is played once, at the end of the way up. In threes, fours and thirds it's played both ways (6 7 8, then 8 7 6), so no group is a note short and the way down falls on the click as the way up does: with a group to a click (threes in triplets, fours in sixteenths, thirds in eighths), every group starts on one.

- **The line over the neck** says where your hand is: which way the walk is crossing the strings, or which half of the scale you're on, and the frets under your fingers, such as *Down, frets 5 to 8* or *Up, frets 2 to 5*. A scale's frets are its box's. Up the neck, its right end says the fret your index finger goes to when the walk next turns, *Next turn: fret 6*. The last time across has none, and in place the hand doesn't move, so there's none, nor for a scale. For a run played more than once through, the right end says which time through you're on, *Repeat 2 of 4*, before any next turn. On a phone under 600 px tall held upright, the line is left out: the tab names each time across or half.
- **The neck** holds the whole run, the group you're on and the next standing out at your hand's place. See [Reading the neck](#reading-the-neck). For a run played more than once through, it holds the time through you're on and the first group of the next, so a place is never piled deeper than in a single time through.
- **The tab** is the whole run as guitar tab: six lines, the high e on top, a fret number for each note in the order played. A thin rule parts the groups, and a stronger one each time across or half from the next, its name over it, *Back, frets 6 to 9* or *Down, frets 2 to 5*. A yellow line stands still left of the middle, so more of what's coming shows than of what's gone, and the tab moves under it: the note on the line is the one to play, in a box that stays on the line at its string: filled in the text's colour, ringed in yellow, the number in it dark. The box is the mark, not the number: whatever part of a number is in the box reads dark on light, and the rest in the number's own colours, the text's until it's heard and its grade's after. So a number wipes into the box as the tab steps and out as it leaves, nothing is switched on or off as it goes, and the line never shows through the box. Once a time across's or half's own name has gone past the left edge, its name stays there. For a run played more than once through, the tab is the whole run, and each time through after the first starts at a rule stronger again, named with it: *Repeat 2, down, frets 5 to 8*.
- **The map**, under the tab, has a mark for each group, a time across's or a half's marks together, and a gap before the next. A walk's groups are its groups of four, and a scale's are the groups its pattern plays: a string's notes for **Up and back**, each run of three or four notes, or each note and the one after next for **Thirds**. Under each time across is the fret your index finger is on, or in place the way it goes, *down* or *back*. Under a scale's halves are *up* and *down*. The group on the line stands out, and a group takes the colour of its worst note once all its notes are heard: green, blue, yellow, then red. For a run played more than once through, the map is the time through you're on, under a row with a stretch for each time through and a thin mark for each group, coloured the same way, so you can see how each went. The time you're on is ringed. Press a mark in the row, or slide along it, to bring that group to the line.

With no run or preview under way, you can look along the run. Drag the tab, or scroll it, and the neck and the line over it go with the note on the tab's line. Press a mark on the map, or slide along it, and its group comes to the line. The map takes the keys too: the arrows move a group, **Page Up** and **Page Down** a time across or a half, **Home** and **End** to either end. Picking anything else, or starting a run, brings the run back to its first note.

A run moves the tab a note at a time, and so does a preview. The tab rests on each note, then slides to the next, starting and stopping gently, and gets there as that note comes up, as you hear its click. The box moves to the next note's string with the tab, in the same time, in one piece. A slide takes a quarter of a second at most, and half a note at most, so the tab rests on every note, even in a preview. The whole tab moves, so nothing on the page is laid out again as it goes. With reduced motion asked for, it steps at once as each note comes up. On a phone on its side the stage has no room for the neck, so it shows the tab, bigger, and the map.

Once a run is over, played to the end or stopped, the stage shows how it went:

- The tab's line and its box go, and the tab stops with the first note that went wrong in the middle, ringed: the first wrong note or note not heard, past any played early or late. With none, it's the first early or late one, and with none of those, the first note.
- The neck counts each place the run played, over every time through: a tick where every note there was right and in time, else how many weren't, tinted as the worst of them. Hover a place, or tap it, for how many times it was played. On a phone held upright the neck goes, and the tab and the map say how the run went.
- The line over the neck goes.
- The map is the way round the run: press a mark, or slide along them, and its group comes to the middle of the tab.

Changing anything, or starting a run, starts the stage over.

### Reading the neck

The exercise is drawn on the neck as you look down at it, with the high e on top. The list below is for the walk. A scale is drawn the same way, but each square is numbered by the note's place in the scale, not by a finger or an order: 1 is the root, so a box that starts a note under the root starts on 7. Its groups follow its pattern: a string's notes for **Up and back**, each run of three or four notes, or each note and the one after next for **Thirds**.

- A square marks each note's string and fret. It's numbered by when it's played in its group of four, so on one string 1 3 2 4 reads 1 3 2 4 across the frets. Hover a square, or tap it on a touch screen, for its finger.
- The places of the group you're on are shaded, each note's string at its fret. On one string that's a bar from the index finger's fret to the pinky's. Across strings it's a square for each note, so on **Diagonal** it's a staircase. Before a run, the first group's places are shaded.
- Only the four notes of the group you're on and the four of the next stand out, on every shape. The shading tells the two apart. The rest of the walk is drawn quieter, and a note played keeps its colour.
- Where the walk plays a note more than once, the ones still to come wait behind the one in front, offset up and to the right. Each slides to the front as its group comes up. The ones played drop behind, down and to the left. A pile shows two behind the one in front at most. However deep it gets, it stays whole on the neck, and the neck doesn't scroll up and down. On a short phone held upright the squares get smaller for it, 16 px at the least.
- Under the neck, each fret has the name of the finger that plays it, with **Fingers** on under **Show**. The walk's four are named from the index finger's fret, and move with the hand up the neck. A scale's are its box's: one finger a fret, and *reach* on a fret outside those four, which your index finger stretches back to or your pinky stretches on to. Hover a scale's square, or tap it, for its finger too. On a phone too short for them, the names are left out.
- Each note is coloured as it's heard. **Legend**, at the stage's top right, says what each colour and mark means, on the neck, the tab and the map, in the walk's words or the scale's.
- Once a run is over, a line under the neck says how many notes were right and in time, whether that's clean, and where the tempo goes. The line is gone when you change a setting. Before a run it shows only if something is in the way, such as a microphone that isn't on.

### The tempo ladder in Drills

Each spider walk pattern, in place or up the neck, from each fret, in each note value, climbs its own ladder. Two patterns that make the same walk share one: on one string, reversed and mirrored do. Each scale box climbs its own too, for each pattern, key and note value. The plain walk's ladders from fret 5 in eighths are the ones Today's Drills block climbs, and a learned box's ladders in G major in eighths are the ones Today's Scale block climbs, so practice here counts there. In threes, Today's ladder is the one in triplets.

The switch at the right of the **Tempo ladder** card's head turns the ladder on or off, and the **i** beside the card's name says what the ladder does. Under them the ladder is drawn as three rungs on their side: the one below at the left, the tempo you're on, lit, in the middle, and the one above at the right. On a phone held upright they stack, the one above on top. The one above is the tempo two clean runs in a row reach, and a square on it fills for each clean run. The one below is the tempo two runs in a row that aren't clean drop to, and a crossed square on it fills for each. At 160 bpm, the top, there's no rung above, and at 40 bpm none below. With the ladder off, the rungs are dimmed.

**Your ladders**, in the same card, has a tile for each ladder you've climbed, and the one picked, both exercises' together, as many to a row as fit. A ladder is climbed once its tempo has moved from 60 bpm, or a run that counts towards its next step has been played on it. A walk's tile has the finger order over the fret at the left; a shape across strings is drawn small beside the order, and the **Reverse** and **Mirror** switches' icons mark what changes on the way back. A walk up the neck says so before the fret: *up the neck from fret 5*. A scale's has the box and pattern, such as *Box 2 thirds*, over the key. Each has the tempo over the note value at the right. The tile picked is lit, and those Today climbs are tagged **Today**. Pick a tile to play that ladder: its exercise goes on the stage, with everything it plays. The scales come first, by box, then pattern, then key, G first, then note value. Then the walks, by finger order, then shape, then in place before up the neck, then the way back, then fret, then note value.

| Ladder | What − and + do | What a run does |
| --- | --- | --- |
| On | They move the rung, and its runs start over. | It climbs or drops the rung, as in [Today](#the-tempo-ladder). |
| Off | They set the tempo that runs are played at. It starts where the rung was. | It leaves the ladder as it is. |

Each run played to the end adds to the grid.

### This run

**This run** counts the notes of the run under way, or the last one, right and in time, and the runs played since the page opened. Once a spider walk or a scale is played to the end, it writes the run under them as tab, a line a time across the strings or a half of the scale: its way and frets over it, *Down, frets 5 to 8* or *Up, frets 2 to 5*, and at the right how many of its notes were right and in time, *22 of 24*. Each note's fret is on its string, the high e on top, in the colour of how it went, with a rule between groups. Hover a note, or tap it, for its string, fret and how it went. A line holds 24 notes at most, the most a time across of the walk has, so no line's notes are closer together than the walk's. A half of a scale with more, in threes or fours, goes on over as many lines as it takes, each after the first *Frets 2 to 5, on*. On a phone a line holds 12, and each time across or half takes two lines at least. A run you stop isn't written. Starting another run, or changing anything, takes the tab away.

A run played more than once through is written one time through at a time, each folded to a line: *Repeat 2*, how many of its notes were right and in time, and a row of ticks. The rows line up note for note, so a slip that keeps coming back shows as a column. Open a time through to see it as tab.

### Drills history

Every walk or scale played to the end is saved in this browser, in Drills or as Today's Drills block. A run you stop isn't. The History card, under **This run**, shows:

- the number of runs and the time practised
- the share of notes right and in time, and of clean runs, over the last 10 runs
- a chart of the notes right and in time in recent runs
- a table of the last 8 runs: when, the exercise, the note value, the tempo, and the notes right and in time

A walk is named as under **Your ladders**, with its fret: the shape's small drawing, the **Reverse** and **Mirror** icons, and *up the neck* if the hand moved. A scale is named as on the stage: its box and pattern, then its key, such as *Box 2 in thirds G major*. Under each run is a tick for every note, in the colours of the notes on the neck. Hover a tick, or tap it on a touch screen, to see its number and how far off it was. After the ticks, a run can say *off the ladder*, *in Today* and *clean*. A run played more than once through says *4× through* after its exercise, and has a row of ticks for each time through, one under another, lined up note for note. **Legend**, at the card's top right, says what the colours mean and what makes a run clean.

**Export** downloads everything the app keeps as JSON. **Clear** deletes the Drills runs only. Your tempo ladders, your settings and your Chords and Rhythm history are kept.

## Tuner

The tuning-fork button beside Settings, top right, opens the tuner. Press it again to close the tuner and go back to the view you were in. `T` does the same from any view, and `#tuner` opens the tuner directly. Switching views stops a run.

- Play one string. The tuner shows the note, how many cents off it is on a needle, and whether to tighten or loosen the string.
- The tuner picks the nearest string by itself. To tune a string that is far off, choose the string yourself.
- A string held in tune for half a second gets a check.
- The reference pitch is adjustable: A4 = 430 to 450 Hz, with − and + or typed.

## Light or dark

Helio is dark until you pick light, whatever your device prefers. The sun button, first of the three at the top right, switches to light: near-black ink on bone paper. In light it shows a moon, and switches back. Your choice is kept in this browser.

On a screen under 369 px wide, the name beside the logo makes way for the three buttons.

### How the theme is built

- `src/ui/base.css` holds both palettes under the same names: `:root` for dark, `:root[data-theme='light']` for light. The page is light while `<html>` has `data-theme="light"`, and dark otherwise.
- `src/common/theme.ts` sets the attribute, and gives the browser's own bar (`theme-color`) the page's background. The app calls it whenever the setting changes.
- A short script inline in `index.html` does the same for a saved light theme before the app loads, so the page never shows dark first. `src/common/theme.test.ts` fails if its colours or its storage key drift from `base.css` and the settings.

Pick a colour by its role, so both themes keep their contrast:

| Name | What it's for |
| --- | --- |
| `--accent` | The accent as text, a line or a mark. Yellow in dark, a deep gold in light. |
| `--accent-fill` | The yellow block, always with `--accent-ink` on it |
| `--signal-ink` | Text on a block of `--accent`, `--good`, `--bad` or `--info` |
| `--scrim` | The dim behind a dialog |

A lesson that names the accent takes the word from `ACCENT_NAMES` in `src/common/theme.ts`: yellow in dark, gold in light.

`src/ui/contrast.test.ts` holds the pairs to their contrast in both themes.

## Settings

The gear button, top right, in every view. On a screen at least 1100 px wide the sections are in two columns, the second from Chord detection on, so that all of them show without scrolling.

| Section | What's in it |
| --- | --- |
| Microphone | Input, level meter, noise gate |
| Sound cues | Their volume |
| Timing | The timing offset, as a line on a bar and in milliseconds, and **Calibrate** |
| Screen | **Keep awake** |
| Chord detection | What the mic is hearing, note by note. Then strictness, responsiveness and guitar tone. |
| Buzz detection | Sensitivity, the buzz meter, **Re-learn clean sound** |

### Strictness

How close a match must be, how sure the app must be that a string is sounding, and how loud one must be to count as ringing when it shouldn't.

| Setting | What it rejects |
| --- | --- |
| Lenient | It doesn't check for missing strings, and lets quieter extra and stray notes through. |
| Normal | A missing string, an extra open string and a stray note. |
| Strict | The same three, each held tighter. |

### Responsiveness

How quickly the live feedback in the Chords view follows the sound. A ringing chord's readings waver: a string fades before the rest, or two close chords trade places. Showing each reading at once flickers.

| Setting | A new reading shows |
| --- | --- |
| Fast | At once |
| Balanced, the default | Once it has lasted 0.2 s |
| Steady | Once it has lasted 0.4 s |

The first word on a strum still comes at once. Scoring and the tuner don't depend on this setting.

### Guitar tone

| Tone | For |
| --- | --- |
| Acoustic | An acoustic guitar |
| Clean | An electric through a clean or lightly crunchy amp |
| Distorted | An electric through an overdriven amp |

Distortion mixes a chord's notes into new ones. On a clean tone those would count as stray notes. On *Distorted*, the app works out which notes each chord makes through distortion, and looks for mistakes only among the rest.

What you give up on *Distorted*:

- Fewer mistakes can be heard. Right chords still pass. On synthesized high-gain strums the app still catches about 70% of strings left out, 80% of strings a fret off and 65% of muted strings ringing. On a clean tone it catches all of them.
- Very heavy distortion can make the app reject chords played right.
- Buzz detection is off, since distortion reads as fret buzz.

The app listens for distortion as you play:

- On *Clean*, it offers to switch the tone if your guitar sounds distorted. It never offers on *Acoustic*, which can't be distorted.
- On *Distorted*, it warns when the distortion is heavy enough to make judging unreliable. It suggests you turn the gain down, or give the app your guitar's dry signal (DI) and choose *Clean*.

### Buzz detection

Buzz detection is always on with an acoustic or clean tone. The right chord also has to ring clean before it counts.

- A chord still buzzing when time runs out scores as *buzzing*, with a zigzag.
- The live indicator tells you while it's happening.
- A buzz meter shows the level against the line where it starts counting.
- **Sensitivity** (Relaxed, Normal or Picky) sets how far above your clean playing the line sits.
- Use **Re-learn clean sound** after changing guitar, strings or mic.

Buzz detection needs a mic that captures up to about 7 kHz. Bluetooth headset mics usually don't, so use the laptop's built-in mic or a USB mic. On a mic that doesn't, chords are still judged, but not for buzz. [How the line is learned](listening.md#buzz-detection).

### Sound cues

A short tone for a right chord, a lower one for a miss, and ticks for the countdown. The cues are pitched outside the range the mic listens to, and are taken out of what the mic hears, so they can play through speakers.

**Volume** also sets the metronome's click and the notes Helio plays. The cues and the click are at their loudest about two thirds of the way up. From there up, only the notes get louder.

### Timing

Sound takes a moment to leave the speakers, and a note takes a moment to reach Helio. Your browser estimates how long, and is often tens of milliseconds short. The **timing offset** is what Helio adds to that estimate when it times a note against the click, in Drills, Today and Rhythm.

The bar shows it as a yellow line, from 100 ms before the browser's estimate (the small mark at 0) to 400 ms after it. The number beside it is the same offset in milliseconds.

| The line under the number says | What it means |
| --- | --- |
| Not measured yet. | No offset: Helio goes by the browser's estimate. |
| Measured from the click. | Through speakers, Helio hears its own click and measures the offset from it, in every run. This is the last one it measured. |
| Set by you. | You set it, and Helio keeps to it. **Reset** goes back to measuring. |

You can set it two ways:

- **By hand.** The two buttons move it a millisecond at a time, or type a number. A bigger offset makes your notes read earlier.
- **By playing.** Press **Calibrate**, and pick one note on every click. After four picks the line starts to follow where your picks land. Of the sounds around a click the loudest counts as your pick, so setting the pick on the string ahead of the beat doesn't move the line. Press **Stop** once it has settled. It stops by itself after 32 clicks. A run under way in the view behind Settings is stopped first.

Set it by playing when you wear headphones, where Helio can't hear its click, and again when you change them. Calibrating takes the way you play with the click as on the click: if you tend to pick a little early, that is taken out too.

[How Helio keeps time](timing.md#how-late-the-app-hears-a-note) has the method and its limits.

### Keep awake

Your hands are on the guitar, so Helio keeps the screen on while it's showing. The screen doesn't dim or lock, in any view, with or without a run. **Keep awake** is on by default. Turn it off to leave the screen to your device's own settings.

While another tab or app is in front, the screen sleeps as usual. Back in Helio, it stays on again.

Some browsers can't keep the screen awake. There the switch is off, and the line under it says so. A phone may also refuse while its battery saver is on. Helio asks again each time you click, tap or press a key.

## Keyboard shortcuts

| Key | What it does | Where |
| --- | --- | --- |
| `Space` | Start or stop a run | Chords, Rhythm, Today's exercises, Drills, and the lessons with a run |
| `T` | Open or close the tuner | Any view |
| `H` | Show or hide the chart | Chords |
| `H` | Take a hint | Learn: Find it |
| `→` | Skip the chord | Chords, in Practice mode |
| `↑` `↓` | Time per chord, ±0.5 s. Hold `Shift` for ±1 s. | Chords, in Challenge mode |
| `Enter` in a number's box | Keep the number typed, and leave the box. Leaving it any other way keeps it too. A number past a limit becomes the limit. | Every number with − and + beside it |
| `Escape` in a number's box | Put back the number it had | Every number with − and + beside it |
| `↑` `↓` in a number's box | A step up or down, as + and − | Every number with − and + beside it |
| `↓` on the view menu, then `↑` `↓` and `Enter` | Open the menu and pick a view | The view menu |
| `↓` on a dropdown, then `↑` `↓`, `Home` `End` and `Enter` | Open its list and pick from it. In the **Order** list, `→` reaches a saved order's **X**, and `←` goes back. | Every dropdown: **Notes to a click**, **Order** and the scale's **Key** and **Pattern** in Drills, **Progression**, **Strumming** and each bar's chord in Rhythm, and **Input** in Settings, the intro and the tuner |
| `Escape` | Close a dropdown's list. In Settings, the next `Escape` closes Settings. | Every dropdown |
| `Escape` | Stop entering an order on the dots | Drills, under **Advanced** |
| `Escape` | Skip the intro | The intro |

`Space` and `T` do nothing while Settings is open, or while a number is being typed: `Enter` leaves its box.

## Your data

Everything is kept in `localStorage`. It stays on this device, in this browser. Clearing the site's data deletes it, so use **Export** to keep a copy.

| Key | What it holds |
| --- | --- |
| `helio:runs:v1` | Chords runs, the newest 500 |
| `helio:chords:v1` | Each chord's record: how often it was right, how many times in a row, and its average change time |
| `helio:rhythm:v1` | Rhythm runs, the newest 200 |
| `helio:settings:v1` | Settings, the theme, and which side panels are folded |
| `helio:practice:v1` | The practice log behind the activity grid |
| `helio:today:v1` | Today's plan |
| `helio:ladder:v1` | The tempo ladder: a rung for each exercise climbed |
| `helio:drills:v1` | The picks in Drills: each exercise's, which is on the stage, whether **Pattern** is on **Advanced**, whether **Fingers** is on, and your own finger orders |
| `helio:drill-runs:v1` | Drills runs, the newest 200 |
| `helio:learn:v1` and `helio:learn:…:v1` | Which lessons are done, and each lesson's own progress |

The app was renamed twice. Data saved under `chord-dojo:…` or `open-chord-trainer:…` moves to the new keys on the first visit (`src/common/storage.ts`).
