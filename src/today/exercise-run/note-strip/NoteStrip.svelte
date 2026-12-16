<!--
  A run's notes as a strip of boxes, each numbered by its fret: the note to play now outlined,
  and each note coloured by how it went once it's heard, or is missed.
-->
<script lang="ts">
  import { gradeNote } from '../../timing.ts';
  import { STRING_LABELS } from '../../../learn/scale/scale.ts';
  import type { NoteRunner } from '../../runner.svelte.ts';
  import type { TimingPlan } from '../../timing.types.ts';

  interface Props {
    runner: NoteRunner;
    plan: TimingPlan;
    id: string;
  }

  let { runner, plan, id }: Props = $props();
</script>

<ol class="timing-strip" {id} data-downbeat={runner.downbeat ?? ''}>
  {#each runner.results.length ? runner.results : plan.notes.map((note) => ({ note, heard: null })) as result, i (i)}
    <!-- A note not heard is missed once the run is over, or the clock is well past it. -->
    {@const grade = result.heard || (runner.results.length && (!runner.running || i < runner.now - 1)) ? gradeNote(result) : ''}
    <li class={grade} class:now={i === runner.now} title="{STRING_LABELS[result.note.string]} fret {result.note.fret}">{result.note.fret}</li>
  {/each}
</ol>
