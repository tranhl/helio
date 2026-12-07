<!--
  The legend for a timed exercise's notes: how to read them (on the neck, the spider walk; or as a
  strip), what each colour says about how a note went, and what makes a run clean; the children
  add to it.
-->
<script lang="ts">
  import { CLEAN_SHARE } from './plan.ts';
  import { CLOSE, TIGHT } from '../rhythm/rhythm.ts';
  import type { Snippet } from 'svelte';

  interface Props {
    /** On the neck (the spider walk), or as a strip. */
    neck: boolean;
    children?: Snippet;
  }

  let { neck, children }: Props = $props();
  const ms = (seconds: number) => Math.round(seconds * 1000);
</script>

<div class="run-key">
  <ul class="key-row" aria-label="Reading the notes">
    {#if neck}
      <li><span class="key-swatch" aria-hidden="true">1</span>Order on its string</li>
      <li><span class="key-swatch now" aria-hidden="true">1</span>Play now</li>
      <li><span class="key-swatch hand" aria-hidden="true"></span>String you're on</li>
      <li><span class="key-swatch far" aria-hidden="true">1</span>Other strings</li>
    {:else}
      <li><span class="key-swatch" aria-hidden="true">5</span>Fret</li>
    {/if}
  </ul>
  <ul class="key-row" aria-label="How each note went">
    <li><span class="key-swatch tight" aria-hidden="true"></span>Within {ms(TIGHT)} ms</li>
    <li><span class="key-swatch close" aria-hidden="true"></span>Within {ms(CLOSE)} ms</li>
    <li><span class="key-swatch late" aria-hidden="true"></span>Early or late</li>
    <li><span class="key-swatch wrong" aria-hidden="true"></span>Wrong note</li>
    <li><span class="key-swatch missed" aria-hidden="true"></span>Not heard</li>
  </ul>
  <p class="key-note">
    A run is clean with {Math.round(CLEAN_SHARE * 100)}% of its notes right and within {ms(CLOSE)} ms.
    {@render children?.()}
  </p>
</div>
