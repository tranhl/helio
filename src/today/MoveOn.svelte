<!--
  The plan about to move on (see Today.upNext): where to, and a countdown to it, a number
  ticking down and a bar draining over the seconds left; Go now goes at once, Stay here stays.
-->
<script lang="ts">
  import { blockTitle } from './blocks.ts';
  import { MOVE_ON, today } from './today.svelte.ts';

  let { id }: { id: string } = $props();
  const to = $derived(today.upcoming);
</script>

{#if today.upNext}
  <div class="move-on" {id} role="status" style:--move-on="{MOVE_ON}s">
    {#key today.upNext.left}<span class="move-on-count" aria-hidden="true">{today.upNext.left}</span>{/key}
    <span class="move-on-text">
      {#if to}Moving on to <strong>{blockTitle(to)}</strong>{:else}Plan done: back to <strong>Today</strong>{/if}<span class="sr-only">
        in {MOVE_ON} seconds</span
      >
    </span>
    <button type="button" class="btn small primary" onclick={() => today.moveOn()}>Go now</button>
    <button type="button" class="btn small ghost" onclick={() => today.stay()}>Stay here</button>
    <span class="move-on-drain" aria-hidden="true"></span>
  </div>
{/if}
