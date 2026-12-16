<!-- Lesson 1's part 2 of the major scale, build a box: box 1 a note at a time, the hand still, each note played or stepped to. -->
<script lang="ts">
  import { ACCENT_NAMES } from '../../../../common/theme.ts';
  import { settings } from '../../../../settings/settings.svelte.ts';
  import { degreeOf, FINGERS, G_MAJOR, noteName, STRING_LABELS } from '../../scale.ts';
  import { BUILD, BUILD_HAND, buildStep } from '../hand.ts';
  import { scaleHand as lesson } from '../scale-hand.svelte.ts';
  import Check from '../../../../ui/check/Check.svelte';
  import ScaleNeck from '../../../scale-neck/ScaleNeck.svelte';
  import Button from '../../../../ui/button/Button.svelte';
  import type { NeckDot } from '../../../scale-neck/scale-neck.types.ts';

  const name = (midi: number) => noteName(midi, G_MAJOR);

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
</script>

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
