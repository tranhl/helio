<!--
  A spider walk played to the end, as tab in This run: a line a time across the strings, its name
  and how many of its notes were right and in time over it; on a phone, two lines a time across
  (see tabLines). Six strings, the high e on top, each note's fret on its string in its grade's
  colour, a rule between groups of four. Every line's notes are a column apart, so the lines'
  groups line up under one another.
-->
<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import { STRING_LABELS, STRING_NAMES } from '../learn/scale/scale.ts';
  import { rightInTime } from '../today/timing.ts';
  import { tabLines } from './drills.ts';
  import PassName from './PassName.svelte';
  import type { NoteGrade } from '../today/timing.types.ts';
  import type { SpiderRun } from '../today/today.types.ts';

  interface Props {
    run: SpiderRun;
    /** Each note's grade, by its place in the run. */
    grades: readonly NoteGrade[];
    id: string;
  }

  let { run, grades, id }: Props = $props();

  const STRINGS = [5, 4, 3, 2, 1, 0];
  const WORDS: Record<NoteGrade, string> = { tight: 'in time', close: 'close', early: 'early', late: 'late', wrong: 'wrong note', missed: 'not heard' };
  const phone = new MediaQuery('max-width: 600px');
  const lines = $derived(tabLines(run, phone.current).map((line) => ({ ...line, notes: line.groups.flatMap((group) => group.notes) })));
  /** The most notes on a line: every line has as many columns. */
  const columns = $derived(Math.max(...lines.map((line) => line.notes.length)));
</script>

<div class="run-tab" {id} style:--notes={columns}>
  {#each lines as line (`${line.pass.i}${line.on}`)}
    {@const good = line.notes.filter((note) => rightInTime(grades[note.i])).length}
    <div class="run-tab-line">
      <p class="ends run-tab-head">
        <span><PassName pass={line.pass} on={line.on} /></span>
        <span><b>{good}</b> of {line.notes.length}</span>
      </p>
      <div class="run-tab-grid" role="img" aria-label="{good} of {line.notes.length} right and in time">
        {#each STRINGS as string, row (string)}
          <span class="run-tab-name" style:grid-row={1 + row} aria-hidden="true">{STRING_NAMES[string]}</span>
          <i class="run-tab-string" style:grid-row={1 + row}></i>
        {/each}
        {#each line.notes as note, column (note.i)}
          {#if column && note.group !== line.notes[column - 1].group}<i class="run-tab-rule" style:grid-column={2 + column}></i>{/if}
          <span
            class="run-note {grades[note.i]}"
            style:grid-row={6 - note.string}
            style:grid-column={2 + column}
            title="{STRING_LABELS[note.string]} string, fret {note.fret}, {WORDS[grades[note.i]]}">{note.fret}</span
          >
        {/each}
      </div>
    </div>
  {/each}
</div>
