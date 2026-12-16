<!--
  The Today view: the activity grid, and the day's plan, block by block (see
  today.svelte.ts). The scale is played here; each other block opens its own view (the spider
  walk, Drills), with a bar there leading back. Once the block under way is done, the next
  comes up by itself.
-->
<script lang="ts">
  import { blockGoal, blockTitle, clock, startLabel } from './blocks.ts';
  import { finished, LENGTHS } from './plan.ts';
  import { playedHere, today } from './today.svelte.ts';
  import { navigation } from '../app/navigation.svelte.ts';
  import { openBlock } from './open.ts';
  import Check from '../ui/check/Check.svelte';
  import ActivityGrid from './activity-grid/ActivityGrid.svelte';
  import ExerciseRun from './exercise-run/ExerciseRun.svelte';
  import MoveOn from './move-on/MoveOn.svelte';
  import Segmented from '../ui/segmented/Segmented.svelte';
  import Button from '../ui/button/Button.svelte';

  const plan = $derived(today.plan);
  const run = $derived(today.run);
  const done = $derived(plan.blocks.filter((b) => b.status === 'done').length);
  /** The block to do next: the one under way, else the first still to do. */
  const next = $derived(today.active ?? plan.blocks.find((b) => b.status === 'todo')?.kind);
</script>

<main class="learn-view today-view" id="todayView" aria-label="Today" hidden={navigation.view !== 'today'}>
  <div class="learn-head">
    <span class="kicker">Daily practice</span>
    <h1 class="learn-title small">Today</h1>
    <p class="learn-lede">
      A plan for the day, built from what you've learned. Everything you finish, here or anywhere in the app, adds to the grid: a square a day, darker the
      more you did.
    </p>
  </div>

  <section class="lesson-part today-part" aria-labelledby="activityTitle">
    <ActivityGrid />
  </section>

  <section class="lesson-part today-part" aria-labelledby="todayPlanTitle">
    <div class="play-row">
      <h2 class="run-title ends" id="todayPlanTitle"><span>Today's plan</span> <span class="note"><b>{done}</b> of {plan.blocks.length} done</span></h2>
      <span class="spacer"></span>
      <Segmented
        id="todayLength"
        aria-label="Minutes today"
        options={LENGTHS.map((value) => ({ value, label: `${value} min` }))}
        value={plan.length}
        onpick={(length) => today.setLength(length)}
      />
    </div>
    <ol class="today-blocks" id="todayBlocks">
      {#each plan.blocks as block, i (block.kind)}
        {@const active = today.active === block.kind}
        <li class="today-block {block.status}" class:active data-kind={block.kind}>
          <span class="block-mark" aria-hidden="true">
            {#if block.status === 'done'}<Check />{:else}{i + 1}{/if}
          </span>
          <div class="block-text">
            <h3>{blockTitle(block)}</h3>
            <p>{blockGoal(block)}</p>
          </div>
          <span class="block-time">{active ? `${clock(today.elapsed)} of ${block.minutes}:00` : `${block.minutes} min`}</span>
          <div class="block-actions">
            {#if block.status === 'todo'}
              {#if !(active && playedHere(block))}
                <Button variant={block.kind === next ? 'primary' : undefined} small onclick={() => openBlock(block)}>
                  {active ? 'Carry on' : startLabel(block)}
                </Button>
              {/if}
              {#if active}<Button small onclick={() => today.mark(block.kind, 'done')}>Done</Button>{/if}
              <Button variant="ghost" small onclick={() => today.mark(block.kind, 'skipped')}>Skip</Button>
            {:else}
              <span class="block-status">{block.status === 'done' ? 'Done' : 'Skipped'}</span>
              <Button variant="ghost" small onclick={() => today.mark(block.kind, 'todo')}>Undo</Button>
            {/if}
          </div>
          {#if active && playedHere(block) && run}
            <ExerciseRun {block} {run} />
          {/if}
          {#if today.upNext?.from === block.kind}<MoveOn id="todayUpNext" />{/if}
        </li>
      {/each}
    </ol>
    {#if finished(plan)}
      <p class="say good" id="todayDone">That's the plan done for today. Come back tomorrow for the next.</p>
    {/if}
  </section>
</main>
