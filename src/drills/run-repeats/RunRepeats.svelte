<!--
  A run played several times through, in This run: a fold a time through, its head saying which,
  and how many of its notes were right and in time at the right; under it a row of ticks
  (RepeatStrip) that lines up with the other times' rows note for note, so a slip that comes back
  each time shows as a column. Opened, the time through is written as tab (RunTab), a line a pass.
  The folds start closed: eight times through is eight rows, not a wall of tab.
-->
<script lang="ts">
  import { rightInTime } from '../../today/timing.ts';
  import RepeatStrip from '../repeat-strip/RepeatStrip.svelte';
  import RunTab from '../run-tab/RunTab.svelte';
  import FoldChevron from '../../ui/fold-chevron/FoldChevron.svelte';
  import type { NoteGrade } from '../../today/timing.types.ts';
  import type { RunRepeat, StageRun } from '../../today/today.types.ts';

  interface Props {
    run: StageRun;
    /** Each note's grade, by its place in the run. */
    grades: readonly NoteGrade[];
    id: string;
  }

  let { run, grades, id }: Props = $props();

  const columns = $derived(run.repeats[0].notes.length);
  /** The times through opened, by their place in the run: each written as tab once it is. */
  let opened = $state<boolean[]>([]);
  /** A time through on its own, as RunTab writes a run. */
  const alone = (repeat: RunRepeat): StageRun => ({ repeats: [repeat], passes: repeat.passes, groups: repeat.passes.flatMap((pass) => pass.groups), notes: repeat.notes });
</script>

<div class="run-repeats" {id}>
  {#each run.repeats as repeat (repeat.i)}
    {@const good = repeat.notes.filter((note) => rightInTime(grades[note.i])).length}
    <details class="run-repeat" bind:open={opened[repeat.i]}>
      <summary aria-label="Repeat {repeat.i + 1}: {good} of {repeat.notes.length} right and in time">
        <span class="ends run-tab-head"><span
            ><FoldChevron />Repeat <b>{repeat.i + 1}</b></span>{' '}<span><b>{good}</b> of {repeat.notes.length}</span></span>
        <RepeatStrip {repeat} {columns} {grades} />
      </summary>
      {#if opened[repeat.i]}<RunTab run={alone(repeat)} {grades} id="{id}{repeat.i + 1}" />{/if}
    </details>
  {/each}
</div>
