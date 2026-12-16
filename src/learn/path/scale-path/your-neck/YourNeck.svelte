<!-- The major scale path's neck in G: each note of the scale, solid once a box it's in is learned, learning once one has a clean run. -->
<script lang="ts">
  import { boxDrill, CLEAN_RUNS } from '../../../scale/box/box-drill.svelte.ts';
  import { BOXES, degreeOf, G_MAJOR, midiAt, OPEN } from '../../../scale/scale.ts';
  import Legend from '../../../../ui/legend/Legend.svelte';
  import ScaleNeck from '../../../scale-neck/ScaleNeck.svelte';
  import type { LegendGroup } from '../../../../ui/legend/legend.types.ts';
  import type { NeckDot } from '../../../scale-neck/scale-neck.types.ts';

  const LEGEND: LegendGroup[] = [
    {
      label: 'How each box is coming along',
      items: [
        { swatch: 'neck-dot done', digit: '1', text: 'Solid' },
        { swatch: 'neck-dot note', digit: '1', text: 'Learning' },
        { swatch: 'neck-dot dim', digit: '1', text: 'Not yet' },
      ],
    },
  ];

  // The neck in G: each note of the scale, solid once a box it's in is learned, learning once one has a clean run.
  const learned = $derived(BOXES.filter((box) => boxDrill.cleanRuns(box.number) >= CLEAN_RUNS));
  const learning = $derived(BOXES.filter((box) => boxDrill.cleanRuns(box.number) > 0));
  const dots = $derived(
    OPEN.flatMap((_, string) =>
      Array.from({ length: 16 }, (_, fret): NeckDot | null => {
        const degree = degreeOf(midiAt({ string, fret }), G_MAJOR);
        if (!degree) return null;
        const inBox = (boxes: typeof BOXES) => boxes.some((box) => box.frets[string].includes(fret));
        return { string, fret, label: String(degree), kind: inBox(learned) ? 'done' : inBox(learning) ? 'note' : 'dim' };
      }).filter((dot) => dot !== null),
    ),
  );
</script>

<section class="lesson-part scale-part" aria-labelledby="yourNeck">
  <div class="play-row">
    <h2 class="run-title" id="yourNeck">Your neck, in G</h2>
    <span class="spacer"></span>
    <Legend id="pathLegend" groups={LEGEND} />
  </div>
  <ScaleNeck
    from={0}
    to={15}
    {dots}
    id="pathNeck"
    label="The G major scale on the neck, frets 0 to 15. Solid: boxes {learned.map((b) => b.number).join(', ') || 'none yet'}."
  />
  <p class="key-note">Numbers are the notes of the scale: 1 is G, the note the key is named after. A box is solid after {CLEAN_RUNS} clean runs.</p>
</section>
