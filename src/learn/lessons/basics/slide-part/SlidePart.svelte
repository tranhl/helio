<!-- Lesson 0's part 2, each fret is one note higher: the E shape where it is now, its name, and the frets to move it to, played or picked (see slide-part.css). -->
<script lang="ts">
  import { LOW_E_NOTES } from '../barre.ts';
  import { basics } from '../basics.svelte.ts';
  import ShapeChart from '../shape-chart/ShapeChart.svelte';

  const name = $derived(LOW_E_NOTES[basics.fret]);
  // Under part 2's chord: where the shape is. A line with `finger` shows the index finger's dot.
  const where = $derived(
    basics.fret === 0
      ? [{ text: 'Open E' }, { text: 'No barre' }]
      : basics.fret === 12
        ? [{ finger: true, text: 'on fret 12' }, { text: 'E again,' }, { text: 'an octave up' }]
        : [{ text: 'E shape' }, { finger: true, text: `on fret ${basics.fret}` }],
  );
</script>

<div class="part-text">
  <h2 id="part2Title"><span class="part-no">2</span>Each fret is one note higher</h2>
  <p>
    Slide the whole shape up a fret and every string goes up one note together. The chord sounds the same, just higher, and gets a new name. Try it on
    your guitar: slide the shape up and down, and the chart follows what the app hears. No guitar to hand? Pick a fret below.
  </p>
</div>
<div class="shape-slide">
  <figure class="play-chart">
    <span class="chart-tag">Play this</span>
    <ShapeChart fret={basics.fret} label="{name} major, the E shape with the index finger at fret {basics.fret}. Play this." />
    <figcaption id="slideCaption">{basics.fret === 0 ? 'Open E, no barre' : `${name}, barre on fret ${basics.fret}`}</figcaption>
  </figure>
  <div class="slide-name">
    <span class="slide-chord" id="slideChord">{name}</span>
    <span class="slide-where" id="slideWhere">
      {#each where as line (line.text)}
        <span>{#if line.finger}<span class="finger root small" aria-label="Index finger">1</span>{/if}{line.text}</span>
      {/each}
    </span>
  </div>
  <div class="slide-frets">
    <span class="field-label ends"><span>Move the shape</span> <span class="note">the low E string</span></span>
    <div class="fret-picker" id="fretPicker">
      {#each LOW_E_NOTES as note, n (n)}
        <button type="button" aria-pressed={n === basics.fret ? 'true' : 'false'} aria-label="Fret {n}: {note}" onclick={() => basics.pick(n)}>
          <span class="fp-note">{note}</span><span class="fp-fret">{n}</span>
        </button>
      {/each}
    </div>
    <p class="hint">Top: the note at each fret of the low E string. Bottom: the fret number. The chord takes the name of the note under your index finger.</p>
  </div>
</div>
