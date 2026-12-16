<!-- Lesson 0's part 1, your finger becomes the nut: the open E, played with fingers 2, 3 and 4 to leave the index finger free. -->
<script lang="ts">
  import { basics } from '../basics.svelte.ts';
  import Check from '../../../../ui/check/Check.svelte';
  import ShapeChart from '../shape-chart/ShapeChart.svelte';

  // A barre played in part 1, before the open E it asks for.
  const barreTooSoon = $derived(basics.part === 1 && basics.heard !== null && 'fret' in basics.heard && basics.heard.placed && basics.heard.fret > 0);
</script>

<div class="part-text">
  <h2 id="part1Title"><span class="part-no">1</span>Your finger becomes the nut</h2>
  <p>
    In an open E chord, three strings ring open: from the nut, the white bar at the top of the neck. Lay your index finger flat across a fret and it does
    the nut's job. Every string it holds rings from there instead.
  </p>
  <p>
    That's all a barre is, and you'll play one in part 2. For now, play the open E with fingers 2, 3 and 4 instead of 1, 2 and 3: that leaves your index
    finger free to become the barre.
  </p>
  <div class="play-row">
    <span class="play-prompt"
      >Play it: the open E, fingered <span class="fingers"
        ><span class="finger">2</span><span class="finger">3</span><span class="finger root">4</span></span
      ></span
    >
    {#if basics.played[0]}
      <span class="heard-badge" id="part1Heard"><Check />Heard it</span>
    {:else if barreTooSoon}
      <span class="play-note" id="part1Barre">That's the barre, for part 2. Here, just the open E.</span>
    {/if}
  </div>
</div>
<figure class="play-chart">
  <span class="chart-tag">Play this</span>
  <ShapeChart fret={0} label="Open E: 0 2 2 1 0 0, fingered with 2, 3 and 4. Play this." />
  <figcaption>Open E, fingers 2 3 4</figcaption>
</figure>
