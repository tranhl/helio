<!--
  The exercise under way, played in Today: its tempo on the ladder, Start, the notes graded as
  they're played (the spider walk on the neck, a scale as a strip), the note to play now, and
  how the last run went.
-->
<script lang="ts">
  import { BPM_STEP, CLEAN_TO_CLIMB } from './plan.ts';
  import { ladder } from './ladder.svelte.ts';
  import { spiderFingers } from './exercises.ts';
  import { today } from './today.svelte.ts';
  import NoteStrip from './NoteStrip.svelte';
  import RunKey from './RunKey.svelte';
  import RunSay from './RunSay.svelte';
  import WalkNeck from './WalkNeck.svelte';
  import type { Block, TimedExercise } from './today.types.ts';
  import type { TimingPlan } from './timing.types.ts';

  interface Props {
    block: Block & TimedExercise;
    run: TimingPlan;
  }

  let { block, run }: Props = $props();
  const runner = today.runner;
  const rung = $derived(ladder.rung(block));
  const fingers = $derived(block.kind === 'spider' ? spiderFingers(block.fret, run.notes) : null);
</script>

<div class="today-run">
  <div class="play-row">
    <span class="field-label" id="todayTempo">{rung.bpm} bpm · eighths · {run.notes.length} notes</span>
    <span class="spacer"></span>
    <button type="button" class="btn primary" id="todayStart" onclick={() => today.toggle()}>{runner.running ? 'Stop' : 'Start'}</button>
  </div>
  {#if fingers}
    <WalkNeck {runner} plan={run} {fingers} id="todayNeck" />
  {:else}
    <NoteStrip {runner} plan={run} id="todayStrip" />
  {/if}
  <RunSay {runner} verdict={today.verdict} {fingers} id="todaySay" />
  <RunKey neck={fingers !== null}>
    {CLEAN_TO_CLIMB} clean runs in a row and the click speeds up {BPM_STEP} bpm; a run that isn't clean slows it down. The block is done once its
    {block.minutes} minutes are up and the run under way ends, or when you say.
  </RunKey>
</div>
