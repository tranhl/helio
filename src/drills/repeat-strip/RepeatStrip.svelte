<!--
  A time through a run played several times, as a row of ticks, a tick a note in the colour of how
  it went, as History's strips are. The row has a column for each note of the first time through,
  and each note is in the column of the note it's played as there: rows of a run's times through,
  one under another, line up note for note, so a slip that comes back each time is a column. Notes
  a join leaves out at a time's start (see RunRepeat.lead) leave their columns empty.
-->
<script lang="ts">
  import type { NoteGrade } from '../../today/timing.types.ts';
  import type { RunRepeat } from '../../today/today.types.ts';

  interface Props {
    repeat: RunRepeat;
    /** The first time through's notes: the row's columns. */
    columns: number;
    /** Each note's grade, by its place in the run. */
    grades: readonly NoteGrade[];
    /** A tick's title, by its note's place in the run. */
    title?: (i: number) => string;
  }

  let { repeat, columns, grades, title }: Props = $props();

  /** Past this many columns the ticks touch: a gap would leave nothing of them on a phone. */
  const DENSE = 60;
</script>

<ol class="repeat-strip" class:dense={columns > DENSE} style:--columns={columns} style:--lead={repeat.lead} aria-hidden="true">
  {#each repeat.notes as note (note.i)}<li class={grades[note.i]} title={title?.(note.i)}></li>{/each}
</ol>
