<!-- How a timed exercise's notes are drawn and coloured, and what makes a run clean; the children add to it. -->
<script lang="ts">
  import { CLEAN_SHARE } from './plan.ts';
  import type { Snippet } from 'svelte';

  interface Props {
    /** On the neck (the spider walk), or as a strip. */
    neck: boolean;
    children?: Snippet;
  }

  let { neck, children }: Props = $props();
</script>

<p class="key-note">
  {#if neck}
    The neck as you look down at it, high e on top. Each square is a note, numbered by when you play it on its string, 1 first; the Now line under
    the neck names the finger. The string you're on is shaded, and only it and the next stand out. Where the walk comes back to a note, the second time slides to the front as its string comes up.
  {:else}
    Each box is a note, numbered by fret.
  {/if} Green: within 30 ms of the click. Blue: within 60 ms. Yellow: further off. Red: the wrong note. Red outline: not heard. A run is clean with {Math.round(
    CLEAN_SHARE * 100,
  )}% of its notes green or blue.
  {@render children?.()}
</p>
