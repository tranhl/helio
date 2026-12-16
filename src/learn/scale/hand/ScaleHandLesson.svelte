<!--
  Lesson 1 of the major scale, the scale under one hand (see scale-hand.svelte.ts): the same
  note in several places; box 1 built a note at a time; and the hand moved along the neck,
  where five places hold the whole scale.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { ACCENT_NAMES } from '../../../common/theme.ts';
  import { settings } from '../../../settings/settings.svelte.ts';
  import { BOXES, degreeOf, FINGERS, G_MAJOR, noteName, STRING_LABELS } from '../scale.ts';
  import { BUILD, BUILD_HAND, buildStep, handAt, placesOf, placesText, TOP, TWINS } from './hand.ts';
  import { scaleHand as lesson } from './scale-hand.svelte.ts';
  import Check from '../../../ui/check/Check.svelte';
  import Icon from '../../../ui/icon/Icon.svelte';
  import LessonBar from '../../lesson-bar/LessonBar.svelte';
  import ScaleNeck from '../../scale-neck/ScaleNeck.svelte';
  import Segmented from '../../../ui/segmented/Segmented.svelte';
  import Button from '../../../ui/button/Button.svelte';
  import Stepper from '../../../ui/stepper/Stepper.svelte';
  import type { NeckDot } from '../../scale-neck/scale-neck.types.ts';

  onMount(() => scrollTo(0, 0));

  const name = (midi: number) => noteName(midi, G_MAJOR);

  // 1: every place the note picked is.
  const twinOptions = TWINS.map((midi) => ({ value: midi, label: name(midi) }));
  const twinPlaces = $derived(placesOf(lesson.twin));
  const twinDots = $derived(twinPlaces.map((place): NeckDot => ({ ...place, label: name(lesson.twin), kind: 'root' })));

  // 2: box 1 so far, the note to play circled, and where it would have been, past the pinky.
  const said = $derived(buildStep(lesson.step));
  const buildDots = $derived([
    ...BUILD.slice(0, lesson.step).map(
      (note, i): NeckDot => ({
        ...note,
        label: String(degreeOf(note.midi, G_MAJOR)),
        kind: lesson.built || i < lesson.step - 1 ? 'done' : degreeOf(note.midi, G_MAJOR) === 1 ? 'root' : 'note',
        ring: i === lesson.step - 1 && !lesson.built,
      }),
    ),
    ...(said.ghost ? [{ ...said.ghost, label: name(BUILD[lesson.step - 1].midi), kind: 'ghost' } satisfies NeckDot] : []),
  ]);
  const buildFingers = Object.fromEntries(FINGERS.map((finger, i) => [BUILD_HAND.lo + i, finger]));

  // 3: the hand anywhere.
  const at = $derived(handAt(lesson.hand));
  const handDots = $derived(
    at.notes.map(
      (note): NeckDot => ({
        ...note,
        label: String(note.degree),
        kind: note.reach === 'out' ? 'dim' : note.reach === 'stretch' ? 'stretch' : note.degree === 1 ? 'root' : 'note',
      }),
    ),
  );
  const jumps = BOXES.map((box) => ({ value: box.index, label: `Box ${box.number}` }));
</script>

<div class="learn-head">
  <Button variant="ghost" small class="lesson-back" href="#learn/major-scale" id="lessonBack">
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" /></svg>All lessons
  </Button>
  <div class="kicker ends"><span>Lesson 1</span> <span class="facts"><span>3 ideas</span> <span><Icon name="clock" /> 10 min</span></span></div>
  <span class="interactive-tag"><span aria-hidden="true"></span>Interactive lesson: have your guitar ready</span>
  <h1 class="learn-title small">The scale under one hand</h1>
  <p class="learn-lede">
    This lesson uses G major, the major scale that starts on G. Along one string it takes twelve frets, and your hand never stops moving. Guitarists keep the
    hand still instead, and fetch the notes from the other strings. All the notes of the scale your hand can reach without sliding along the neck are called a
    box.
  </p>
</div>

<section class="lesson-part scale-part" aria-labelledby="handPart1">
  <div class="part-text">
    <h2 id="handPart1"><span class="part-no">1</span>The same note is in more than one place</h2>
    <p>
      Play fret 5 on the low E string, then the open A string, played without pressing any fret. They're the same note, A, and exactly as high. That's how a
      guitar is tuned: each open string is the note at fret 5 of the next thicker string. The one exception is the B string, which is the note at fret 4 of the
      G string.
    </p>
    <p>
      So a note on one string is also on the next thinner string, five frets lower (four lower, from G to B). Most notes are in two, three or four places. Pick
      one to see them all.
    </p>
    <p>
      Each place shown is the very same note, not just one with the same name. Twelve frets up any string, every note comes back higher, the way do comes back
      after ti: that's an octave. Notes an octave apart share a name, and aren't shown here.
    </p>
  </div>
  <div class="play-row">
    <span class="field-label">Show every</span>
    <Segmented id="handTwin" aria-label="Show every" options={twinOptions} value={lesson.twin} onpick={(midi) => (lesson.twin = midi)} />
  </div>
  <p class="say" id="handTwinSay" aria-live="polite">{placesText(lesson.twin)}</p>
  <ScaleNeck
    from={0}
    to={TOP}
    dots={twinDots}
    id="handTwins"
    label="Every place the same {name(lesson.twin)} is, frets 0 to {TOP}: {twinPlaces.map((p) => `${STRING_LABELS[p.string]} string fret ${p.fret}`).join(', ')}"
  />
  <p class="key-note">
    The neck is drawn as if you held your guitar up in front of you, strings facing you and the neck to the left: the thinnest string, high e, at the top, and
    the thickest, low E, at the bottom. Fret numbers run along the top; 0 is the open string.
  </p>
</section>

<section class="lesson-part scale-part" aria-labelledby="handPart2">
  <div class="part-text">
    <h2 id="handPart2"><span class="part-no">2</span>Build a box, one note at a time</h2>
    <p>
      Put your index finger on fret 2, then give each finger its own fret: middle on 3, ring on 4, pinky on 5. Leave your hand there. Start on G, the root: the
      note the scale starts on and is named after. Then play up the scale, finding each next note without moving your hand. Play the circled note and the next
      one comes up, or press Next note.
    </p>
  </div>
  <div class="play-row">
    <Button variant="primary" id="handNext" disabled={lesson.step === BUILD.length} onclick={() => lesson.go(1)}>Next note</Button>
    <Button disabled={lesson.step === 1} onclick={() => lesson.go(-1)}>Back</Button>
    <Button variant="ghost" onclick={() => lesson.restart()}>Start over</Button>
    <span class="field-label" id="handStep">Note {lesson.step} of {BUILD.length}</span>
  </div>
  {#if lesson.feedback}
    <p class="say wrong" id="handSay">{lesson.feedback}</p>
  {:else}
    <p class="say" id="handSay" aria-live="polite">{said.text}</p>
  {/if}
  <ScaleNeck
    from={0}
    to={8}
    dots={buildDots}
    hand={BUILD_HAND}
    fingers={buildFingers}
    id="handBuild"
    label="Box 1 so far, the hand on frets 2 to 5: {BUILD.slice(0, lesson.step)
      .map((n) => `${name(n.midi)} on ${STRING_LABELS[n.string]} ${n.fret}`)
      .join(', ')}"
  />
  <p class="key-note">
    Numbers are the notes of the scale, 1 to 7; {ACCENT_NAMES[settings.theme]} 1 is G, the root. Shaded: the frets under your hand. Circled: the note to play. Green: notes played.
    Dashed: where the note would be on the string you were on, past your pinky.
  </p>
  {#if lesson.step === BUILD.length}
    <p class="say good" id="handBuilt">
      {#if lesson.built}<Check />{/if}That's a box: every note of G major your hand reaches with your index finger on fret 2. 17 notes, over two octaves, and
      your hand never moved. The rule that built it: stay under your hand, and when the next note is past your pinky, play it on the next string, five frets
      lower (four, from G to B).
    </p>
  {/if}
</section>

<section class="lesson-part scale-part" aria-labelledby="handPart3">
  <div class="part-text">
    <h2 id="handPart3"><span class="part-no">3</span>Move your hand, get another box</h2>
    <p>
      Slide your hand up the neck, toward the guitar's body, and different notes fall under it. In most places the scale has gaps: play up from the lowest note
      under your hand and some notes are missing, so you'd have to move. In five places every note is there, all under your four fingers or a fret outside,
      where your index finger or pinky stretches for it. Those are the five boxes, numbered up the neck. Each shares some notes with the next, and together they
      cover the neck.
    </p>
  </div>
  <div class="play-row">
    <Stepper
      role="group"
      aria-label="Where your hand is"
      less={{ label: 'Hand down a fret', disabled: lesson.hand <= 1, onclick: () => lesson.moveHand(lesson.hand - 1) }}
      more={{ label: 'Hand up a fret', disabled: lesson.hand >= 12, onclick: () => lesson.moveHand(lesson.hand + 1) }}
    >
      <output id="handFret">Index on fret {lesson.hand}</output>
    </Stepper>
    <Segmented id="handJump" aria-label="Jump to a box" options={jumps} value={lesson.hand} onpick={(fret) => lesson.moveHand(fret)} />
  </div>
  <p class="say" class:good={at.box !== null} id="handSaid" aria-live="polite">{at.text}</p>
  <ScaleNeck
    from={0}
    to={TOP}
    dots={handDots}
    hand={{ lo: lesson.hand, hi: lesson.hand + 3 }}
    id="handNeck"
    label="G major with your index finger on fret {lesson.hand}: {at.text}"
  />
  <p class="key-note">
    Numbers are the notes of the scale, 1 to 7; {ACCENT_NAMES[settings.theme]} 1 is G, the root. Shaded: the frets under your four fingers. Dashed: a note a fret outside your hand,
    that your index finger or pinky stretches for. Grey: out of reach from here.
  </p>
  <div class="play-row">
    <span class="hint">Up next: play box 1 up and back down while the app listens.</span>
    <span class="spacer"></span>
    <Button variant="primary" href="#learn/scale-box-1" id="lessonDone" onclick={() => lesson.finish()}>Finish the lesson</Button>
  </div>
</section>

<LessonBar heard={lesson.heard ?? 'Play the circled note in part 2.'} />
