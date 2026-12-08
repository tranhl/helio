<!--
  What a timed exercise says under its notes: how it counts in, until the first note is due;
  then the note to play now (with its finger, on the spider walk); and once a run is over, how
  it went and the ladder's step after it.
-->
<script lang="ts">
  import { BPM_STEP, MAX_BPM } from './plan.ts';
  import { COUNT_IN } from './timing.ts';
  import { FINGERS, STRING_LABELS } from '../learn/scale/scale.ts';
  import IconText from '../common/IconText.svelte';
  import type { NoteRunner } from './runner.svelte.ts';
  import type { RunVerdict } from './today.types.ts';

  interface Props {
    runner: NoteRunner;
    /** How the last run went, or null. */
    verdict: RunVerdict | null;
    /** Each note's finger, on the spider walk. */
    fingers: number[] | null;
    id: string;
  }

  let { runner, verdict, fingers, id }: Props = $props();
  const next = $derived(runner.now >= 0 ? runner.results[runner.now]?.note : null);
  const step = $derived(verdict?.step);
</script>

<p class="say" class:good={!runner.running && verdict?.clean} {id} aria-live="polite">
  {#if next}
    Now: {STRING_LABELS[next.string]} string, fret {next.fret}{fingers ? `, ${FINGERS[fingers[runner.now] - 1]} finger` : ''}.
  {:else if runner.running || !verdict}
    {COUNT_IN} clicks count you in, then play a note on each.
  {:else}
    {verdict.good} of {verdict.notes} right and in time: {verdict.clean ? 'clean.' : 'not clean yet.'}
    {#if step && step.to.bpm > step.from.bpm}
      Up to {step.to.bpm} bpm.
    {:else if step && step.to.bpm < step.from.bpm}
      Back to {step.to.bpm} bpm.
    {:else if step && verdict.clean}
      One more clean run and it's {Math.min(step.to.bpm + BPM_STEP, MAX_BPM)} bpm.
    {/if}
  {/if}
  {#if runner.status}<span class="hint"><IconText text={runner.status} /></span>{/if}
</p>
