<!-- Lesson 1's part 3 of the major scale, move your hand: the hand anywhere on the neck, where five places hold the whole scale; and the way to finish. -->
<script lang="ts">
  import { ACCENT_NAMES } from '../../../../common/theme.ts';
  import { settings } from '../../../../settings/settings.svelte.ts';
  import { BOXES } from '../../scale.ts';
  import { handAt, TOP } from '../hand.ts';
  import { scaleHand as lesson } from '../scale-hand.svelte.ts';
  import ScaleNeck from '../../../scale-neck/ScaleNeck.svelte';
  import Segmented from '../../../../ui/segmented/Segmented.svelte';
  import Button from '../../../../ui/button/Button.svelte';
  import Stepper from '../../../../ui/stepper/Stepper.svelte';
  import type { NeckDot } from '../../../scale-neck/scale-neck.types.ts';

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
