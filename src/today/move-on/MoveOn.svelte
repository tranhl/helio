<!--
  The plan about to move on, after the block under way is done or skipped: where it goes next,
  counting down (see Countdown), with Go now and Stay here.
-->
<script lang="ts">
  import { blockTitle } from '../blocks.ts';
  import { MOVE_ON, today } from '../today.svelte.ts';
  import Countdown from '../../ui/countdown/Countdown.svelte';
  import Button from '../../ui/button/Button.svelte';

  let { id }: { id: string } = $props();
  const to = $derived(today.upcoming);
</script>

{#if today.upNext}
  <div class="move-on" {id} role="status">
    <Countdown countdown={today.upNext.countdown} label="Moving on">
      <span class="countdown-text move-on-text">
        {#if to}Moving on to <strong>{blockTitle(to)}</strong>{:else}Plan done: back to <strong>Today</strong>{/if}<span class="sr-only"> in {MOVE_ON} seconds</span>
      </span>
      <Button variant="primary" small onclick={() => today.moveOn()}>Go now</Button>
      <Button variant="ghost" small onclick={() => today.stay()}>Stay here</Button>
    </Countdown>
  </div>
{/if}
