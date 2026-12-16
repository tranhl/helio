<!--
  While a block of the day's plan is played in its own view: what it asks for, its clock, and
  the way back to Today; once it's done, the next block coming up. It also tells Today when the
  tuner has all six strings in tune.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { blockGoal, blockTitle, clock } from '../blocks.ts';
  import { STRING_MIDI } from '../../common/chords/chords.ts';
  import { navigation } from '../../app/navigation.svelte.ts';
  import { today } from '../today.svelte.ts';
  import { tuner } from '../../tuner/tuner.svelte.ts';
  import Check from '../../ui/check/Check.svelte';
  import MoveOn from '../move-on/MoveOn.svelte';
  import Button from '../../ui/button/Button.svelte';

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
      <Button small onclick={() => today.mark(block.kind, 'done')}>Done</Button>
    {:else}
      <span class="banner-goal done"><Check /> {block.status === 'done' ? 'Done.' : 'Skipped.'}</span>
    {/if}
    <Button variant={!today.upNext ? 'primary' : undefined} small onclick={() => navigation.show('today')}>Back to Today</Button>
    <MoveOn id="todayBannerNext" />
  </div>
{/if}
