<!--
  What a timed exercise says under its notes: how it counts in, until the first note is due;
  then the note to play now; and once a run is over, how it went and the ladder's step after it.
  Under a neck, which shows the note to play itself, it says only how a run went, and anything
  in the way of one: until there's that to say it is out of sight, there for a screen reader.
-->
<script lang="ts">
  import { BPM_STEP, MAX_BPM, MIN_BPM, notesToAClick } from '../plan.ts';
  import { COUNT_IN } from '../timing.ts';
  import { STRING_LABELS } from '../../learn/scale/scale.ts';
  import IconText from '../../ui/icon-text/IconText.svelte';
  import type { NoteRunner } from '../runner.svelte.ts';
  import type { NoteValue, RunVerdict } from '../today.types.ts';

  interface Props {
    runner: NoteRunner;
    /** How the last run went, or null. */
    verdict: RunVerdict | null;
    /** The note value the run is played in, which the count-in line names. */
    notes: NoteValue;
    /** Whether the notes are on a neck, which shows the one to play. */
    neck?: boolean;
    id: string;
  }

  let { runner, verdict, notes, neck = false, id }: Props = $props();
  const next = $derived(runner.now >= 0 ? runner.results[runner.now]?.note : null);
  const went = $derived(next || runner.running ? null : verdict);
  const step = $derived(went?.step);
</script>

<p class="say" class:good={went?.clean} class:sr-only={neck && !went && !runner.status} {id} aria-live="polite">
  {#if went}
    {went.good} of {went.notes} right and in time: {went.clean ? 'clean.' : 'not clean yet.'}
    {#if step && step.to.bpm > step.from.bpm}
      Up to {step.to.bpm} bpm.
    {:else if step && step.to.bpm < step.from.bpm}
      Back to {step.to.bpm} bpm.
    {:else if step && went.clean}
      One more clean run and it's {Math.min(step.to.bpm + BPM_STEP, MAX_BPM)} bpm.
    {:else if step && step.to.bpm > MIN_BPM}
      One more run that isn't clean and it's back to {step.to.bpm - BPM_STEP} bpm.
    {/if}
  {:else if next && !neck}
    Now: {STRING_LABELS[next.string]} string, fret {next.fret}.
  {:else if !neck}
    {COUNT_IN} clicks count you in, then play {notesToAClick(notes)}.
  {/if}
  {#if runner.status}<span class="hint"><IconText text={runner.status} /></span>{/if}
</p>
