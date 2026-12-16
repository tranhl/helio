<!-- A box lesson's box: with more than one, the box picked; its frets and where each finger goes; and the neck under the hand, the next note to play circled. -->
<script lang="ts">
  import { ACCENT_NAMES } from '../../../../common/theme.ts';
  import { settings } from '../../../../settings/settings.svelte.ts';
  import { BOX_LESSONS, boxDrill as drill } from '../box-drill.svelte.ts';
  import { boxIn, degreeOf, fingerFor, G_MAJOR, spanOf, STRING_LABELS } from '../../scale.ts';
  import ScaleNeck from '../../../scale-neck/ScaleNeck.svelte';
  import Segmented from '../../../../ui/segmented/Segmented.svelte';
  import type { NeckDot } from '../../../scale-neck/scale-neck.types.ts';

  const EXPLAIN: Record<number, string> = {
    1: 'Index finger on fret 2, middle on 3, ring on 4, pinky on 5: every note is under a finger, no stretches. The root, G, is under your middle finger on the low E and high e strings, and under your pinky on the D string.',
    2: 'Index finger on fret 5, middle on 6, ring on 7, pinky on 8. On the D and G strings your index finger also stretches back a fret, to fret 4. The root is under your index finger on the D string, and under your pinky on the B string.',
    3: 'Index finger on fret 7, middle on 8, ring on 9, pinky on 10: every note is under a finger, no stretches. The root is under your pinky on the A string, and under your middle finger on the B string.',
    4: 'Index finger on fret 9, middle on 10, ring on 11, pinky on 12. On the B string your pinky stretches a fret further, to fret 13. The root is under your middle finger on the A string, and under your pinky on the G string.',
    5: 'Index finger on fret 12, middle on 13, ring on 14, pinky on 15. On the G string your index finger stretches back a fret, to fret 11. The root is under your index finger on the G string, and under your pinky on the low E and high e strings.',
  };

  const boxes = $derived(BOX_LESSONS[drill.lesson]);
  const box = $derived(boxIn(drill.box, G_MAJOR));
  const span = $derived(spanOf(box));
  const next = $derived(drill.run[drill.at]);
  const dots = $derived(
    drill.notes.map((note): NeckDot => {
      const degree = degreeOf(note.midi, G_MAJOR);
      return { ...note, label: String(degree), kind: degree === 1 ? 'root' : 'note', ring: note.string === next.string && note.fret === next.fret };
    }),
  );
  const fingers = $derived(Object.fromEntries(Array.from({ length: span.hi - span.lo + 1 }, (_, i) => [span.lo + i, fingerFor(box, span.lo + i)])));
</script>

<section class="lesson-part scale-part box-part" aria-labelledby="boxTitle">
  {#if boxes.length > 1}
    <div class="play-row">
      <span class="field-label">Box, in order up the neck</span>
      <Segmented
        id="boxPick"
        aria-label="Box"
        options={boxes.map((b) => ({ value: b, label: `Box ${b}` }))}
        value={drill.box}
        onpick={(b) => drill.pick(b)}
      />
    </div>
  {/if}
  <div class="part-text">
    <h2 id="boxTitle">Box {drill.box}</h2>
    <span class="field-label facts" id="boxMeta"><span><b>G major</b></span> <span>frets <b>{span.lo}–{span.hi}</b></span> <span><b>{drill.notes.length}</b> notes</span></span>
    <p>{EXPLAIN[drill.box]}</p>
  </div>
  <ScaleNeck
    from={span.lo}
    to={span.hi}
    {dots}
    {fingers}
    id="boxNeck"
    label="Box {drill.box} of G major, frets {span.lo} to {span.hi}: {box.frets
      .map((frets, string) => `${STRING_LABELS[string]} ${frets.join(' ')}`)
      .join('; ')}"
  />
  <p class="key-note">
    Numbers are the notes of the scale, 1 to 7; {ACCENT_NAMES[settings.theme]} 1 is G, the root. Under the frets: the finger that plays each one. Reach: a fret just outside your hand,
    that your index finger or pinky stretches to. Circled: the next note to play.
  </p>
</section>
