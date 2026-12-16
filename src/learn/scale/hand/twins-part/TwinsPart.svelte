<!-- Lesson 1's part 1 of the major scale, the same note is in more than one place: a note picked, and every place on the neck it is. -->
<script lang="ts">
  import { G_MAJOR, noteName, STRING_LABELS } from '../../scale.ts';
  import { placesOf, placesText, TOP, TWINS } from '../hand.ts';
  import { scaleHand as lesson } from '../scale-hand.svelte.ts';
  import ScaleNeck from '../../../scale-neck/ScaleNeck.svelte';
  import Segmented from '../../../../ui/segmented/Segmented.svelte';
  import type { NeckDot } from '../../../scale-neck/scale-neck.types.ts';

  const name = (midi: number) => noteName(midi, G_MAJOR);

  // 1: every place the note picked is.
  const twinOptions = TWINS.map((midi) => ({ value: midi, label: name(midi) }));
  const twinPlaces = $derived(placesOf(lesson.twin));
  const twinDots = $derived(twinPlaces.map((place): NeckDot => ({ ...place, label: name(lesson.twin), kind: 'root' })));
</script>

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
