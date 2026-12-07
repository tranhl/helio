<!--
  The exercise under way, played in Today: its tempo on the ladder, Start, the notes graded as
  they're played (the spider walk on the neck, a scale as a strip), the note to play now, and
  how the last run went.
-->
<script lang="ts">
  import { BPM_STEP, CLEAN_SHARE, CLEAN_TO_CLIMB, MAX_BPM } from './plan.ts';
  import { FINGERS, STRING_LABELS } from '../learn/scale/scale.ts';
  import { spiderFingers } from './exercises.ts';
  import { today } from './today.svelte.ts';
  import NoteStrip from './NoteStrip.svelte';
  import WalkNeck from './WalkNeck.svelte';
  import type { Block, TimedExercise } from './today.types.ts';
  import type { TimingPlan } from './timing.types.ts';

  interface Props {
    block: Block & TimedExercise;
    run: TimingPlan;
  }

  let { block, run }: Props = $props();
  const runner = today.runner;
  const rung = $derived(today.rung(block));
  const next = $derived(runner.now >= 0 ? runner.results[runner.now]?.note : null);
  const verdict = $derived(today.verdict);
  const toGo = $derived(CLEAN_TO_CLIMB - rung.clean);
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
  <p class="say" class:good={!runner.running && verdict?.clean} id="todaySay" aria-live="polite">
    {#if next}
      Now: {STRING_LABELS[next.string]} string, fret {next.fret}{fingers ? `, ${FINGERS[fingers[runner.now] - 1]} finger` : ''}.
    {:else if runner.running}
      Count in: the first note is on the next first beat.
    {:else if verdict}
      {verdict.good} of {verdict.notes} right and in time: {verdict.clean ? 'clean.' : 'not clean yet.'}
      {#if verdict.to.bpm > verdict.from.bpm}
        Up to {verdict.to.bpm} bpm.
      {:else if verdict.to.bpm < verdict.from.bpm}
        Back to {verdict.to.bpm} bpm.
      {:else if verdict.clean}
        One more clean run and it's {Math.min(verdict.to.bpm + BPM_STEP, MAX_BPM)} bpm.
      {/if}
    {:else}
      Press Start: four clicks count you in. {toGo === 1 ? 'One more clean run' : `${toGo} clean runs in a row`} at {rung.bpm} bpm and the click speeds up.
    {/if}
    {#if runner.status}<span class="hint">{runner.status}</span>{/if}
  </p>
  <p class="key-note">
    {#if fingers}
      The neck as you look down at it, high e on top. Each square is a note, numbered by the finger that plays it. The string you're on is shaded,
      and only it and the next stand out. Where the walk comes back to a note, the second time slides to the front as its string comes up.
    {:else}
      Each box is a note, numbered by fret.
    {/if} Green: within 30 ms of the click. Blue: within 60 ms. Yellow: further off. Red: the wrong note. Red outline: not
    heard. A run is clean with {Math.round(CLEAN_SHARE * 100)}% of its notes green or blue. The block is done once its {block.minutes} minutes are up and
    the run under way ends, or when you say.
  </p>
</div>
