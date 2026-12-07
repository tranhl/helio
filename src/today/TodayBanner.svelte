<!--
  While a block of the day's plan is played in its own view: what it asks for, its clock, and
  the way back to Today; once it's done, the next block coming up. It also tells Today when the
  tuner has all six strings in tune.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { blockGoal, blockTitle, clock } from './blocks.ts';
  import { STRING_MIDI } from '../common/chords/chords.ts';
  import { navigation } from '../app/navigation.svelte.ts';
  import { today } from './today.svelte.ts';
  import { tuner } from '../tuner/tuner.svelte.ts';
  import Check from '../common/Check.svelte';

  const block = $derived(today.away && navigation.view !== 'today' ? today.plan.blocks.find((b) => b.kind === today.away) : null);

  $effect(() => {
    if (tuner.reading?.tuned.size === STRING_MIDI.length) untrack(() => today.tuned());
  });
</script>

{#if block}
  <div class="today-banner" id="todayBanner" role="status">
    <span class="kicker">Today</span>
    <strong>{blockTitle(block)}</strong>
    {#if block.status === 'todo'}
      <span class="banner-goal">{blockGoal(block)}</span>
      <span class="block-time">{clock(today.elapsed)} of {block.minutes}:00</span>
      <button type="button" class="btn small" onclick={() => today.mark(block.kind, 'done')}>Done</button>
    {:else}
      <span class="banner-goal done"><Check /> {block.status === 'done' ? 'Done.' : 'Skipped.'}</span>
      {#if today.upNext}
        <span class="block-time" id="todayBannerNext">
          {today.upcoming ? `Up next in ${today.upNext.left} s: ${blockTitle(today.upcoming)}` : `Plan done: back to Today in ${today.upNext.left} s`}
        </span>
        {#if today.upcoming}<button type="button" class="btn small" onclick={() => today.moveOn()}>Go now</button>{/if}
        <button type="button" class="btn small ghost" onclick={() => today.stay()}>Stay here</button>
      {/if}
    {/if}
    <button type="button" class="btn small primary" onclick={() => navigation.show('today')}>Back to Today</button>
  </div>
{/if}
