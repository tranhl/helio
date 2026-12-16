<!-- Lesson 0's part 3, the root names the chord: the E shape at two frets with the notes it plays, then every barre chord as the sum of two questions (see root-part.css), and the way to finish. -->
<script lang="ts">
  import { ACCENT_NAMES } from '../../../../common/theme.ts';
  import { settings } from '../../../../settings/settings.svelte.ts';
  import { LOW_E_NOTES } from '../barre.ts';
  import { basics } from '../basics.svelte.ts';
  import ShapeChart from '../shape-chart/ShapeChart.svelte';
  import Button from '../../../../ui/button/Button.svelte';

  const name = $derived(LOW_E_NOTES[basics.fret]);

  /** Part 3's examples: the same shape, named by the note under the index finger. */
  const ROOT_EXAMPLES = [3, 5];
</script>

<div class="part-text wide">
  <h2 id="part3Title"><span class="part-no">3</span>The root names the chord</h2>
  <p>The root is the note a chord is named after. In the E shape it's the {ACCENT_NAMES[settings.theme]} dots: under your index finger on the low E string, and again higher up.</p>
</div>
<div class="root-examples">
  <span class="field-label">Under each string: the note it plays</span>
  <div class="root-charts">
    {#each ROOT_EXAMPLES as fret (fret)}
      <figure class="root-example">
        <ShapeChart {fret} notes label="{LOW_E_NOTES[fret]} major: the E shape at fret {fret}, its root {LOW_E_NOTES[fret]} on the low E, D and high e strings" />
        <figcaption>
          <span class="root-name">{LOW_E_NOTES[fret]}</span>
          <span class="root-where"><span class="finger root small" aria-label="Index finger">1</span>root on fret {fret}</span>
        </figcaption>
      </figure>
    {/each}
  </div>
</div>
<div class="root-sum-wrap">
  <span class="field-label" id="rootSumLabel">Every barre chord is two questions</span>
  <div class="root-sum" role="group" aria-labelledby="rootSumLabel">
    <div class="sum-term">
      <span class="sum-q"><span class="part-no">1</span>Which shape?</span>
      <ShapeChart fret={Math.max(1, basics.fret)} label="The E shape" />
      <span class="sum-a" id="rootShape">The E shape</span>
    </div>
    <span class="sum-op" aria-hidden="true">+</span>
    <div class="sum-term">
      <span class="sum-q"><span class="part-no">2</span>Where's the root?</span>
      <span class="root-strip" aria-hidden="true">
        {#each LOW_E_NOTES as note, n (n)}<span class:root={n === basics.fret}><b>{note}</b>{n}</span>{/each}
      </span>
      <span class="sum-a" id="rootWhere">Low E string, {basics.fret === 0 ? 'open' : `fret ${basics.fret}`}: {name}</span>
    </div>
    <span class="sum-op" aria-hidden="true">=</span>
    <div class="sum-term sum-chord">
      <span class="slide-chord" id="rootChord">{name}</span>
      <span class="sum-a">{name} major</span>
    </div>
  </div>
</div>
<div class="play-row">
  <span class="hint">Up next: the notes on the low E and A strings, to find any root.</span>
  <span class="spacer"></span>
  <Button variant="primary" href="#learn" id="lessonDone" onclick={() => basics.finish()}>Finish the lesson</Button>
</div>
