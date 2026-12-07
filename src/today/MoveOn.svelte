<!--
  The plan about to move on, after the block under way is done or skipped: where it goes next,
  counting down (see Countdown), with Go now and Stay here.
-->
<script lang="ts">
  import { blockTitle } from './blocks.ts';
  import { MOVE_ON, today } from './today.svelte.ts';
  import Countdown from '../common/Countdown.svelte';

  let { id }: { id: string } = $props();
  const to = $derived(today.upcoming);
</script>

{#if today.upNext}
  <div class="move-on" {id} role="status">
    <Countdown countdown={today.upNext.countdown} label="Moving on">
      <span class="countdown-text move-on-text">
        {#if to}Moving on to <strong>{blockTitle(to)}</strong>{:else}Plan done: back to <strong>Today</strong>{/if}<span class="sr-only"> in {MOVE_ON} seconds</span>
      </span>
      <button type="button" class="btn small primary" onclick={() => today.moveOn()}>Go now</button>
      <button type="button" class="btn small ghost" onclick={() => today.stay()}>Stay here</button>
    </Countdown>
  </div>
{/if}
