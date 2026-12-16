<!--
  The Drills History card's recent runs: a run's exercise and figures under the headings, then a
  tick for each note, coloured as the stage colours it, and any remark. A run played several times
  through is a row of ticks a time through, one under another, lined up note for note (see
  RepeatStrip).
-->
<script lang="ts">
  import { formatWhen, percent } from '../../../common/format.ts';
  import { onOneString, readPattern, SCALE_PATTERN_NAMES, shapeName } from '../../../today/exercises.ts';
  import { ms } from '../../../rhythm/text.ts';
  import { spaced, waysBack } from '../../drills.ts';
  import { repeatsOf, runGrades, runSummary } from '../history.ts';
  import RepeatStrip from '../../repeat-strip/RepeatStrip.svelte';
  import { drillHistory } from '../history.svelte.ts';
  import Check from '../../../ui/check/Check.svelte';
  import Icon from '../../../ui/icon/Icon.svelte';
  import ShapeMark from '../../shape-mark/ShapeMark.svelte';
  import type { NoteGrade } from '../../../today/timing.types.ts';

  const RECENT_RUNS = 8;

  const runs = $derived(drillHistory.runs);

  // Each run's remarks, quiet words after its strip: where it was played, as one phrase (two quiet words side by
  // side would read as one run-on line), then clean, its check mark setting it apart.
  const recent = $derived(
    runs
      .slice(-RECENT_RUNS)
      .reverse()
      .flatMap((record) => {
        const pattern = record.kind === 'spider' ? readPattern(record.pattern) : null;
        if (record.kind === 'spider' && !pattern) return []; // never: every walk kept has a pattern that reads back (see sanitizeRun)
        const summary = runSummary(record);
        const where = [record.ladder ? '' : 'off the ladder', record.today ? 'in Today' : ''].filter(Boolean).join(' ');
        const remarks = [...(where ? [where] : []), ...(summary.clean ? ['clean'] : [])];
        return [{ record, pattern, summary, grades: runGrades(record), remarks, repeated: repeatsOf(record) }];
      }),
  );

  /** A tick's title: the note's number, and how far from its time it was heard, or what went wrong. */
  const tickTitle = (i: number, grade: NoteGrade, offset: number | null) =>
    `Note ${i + 1}, ${grade === 'wrong' ? 'wrong note' : offset === null ? 'not heard' : `${ms(offset)} ${offset < 0 ? 'early' : 'late'}`}`;
</script>

<div>
  <h3 class="sub-head" id="drillsHistoryListHeading">Recent runs</h3>
  <!-- A run a group of two rows, as in the Chords view's table: its figures under the headings, then how each note went and any remark. On a phone each run stacks, its figures as facts. -->
  <table class="run-table" id="drillsHistoryList" aria-labelledby="drillsHistoryListHeading">
    <thead>
      <tr>
        <th scope="col">When</th>
        <th scope="col">Exercise</th>
        <th scope="col">Notes</th>
        <th scope="col" class="num">Tempo</th>
        <th scope="col" class="num">Right &amp; in time</th>
      </tr>
    </thead>
    {#each recent as { record, pattern, summary, grades, remarks, repeated } (record)}
      <tbody>
        <tr class="run-figures">
          <td class="run-when">{formatWhen(record.started)}</td>
          <!-- A walk as a ladder's tile has it: the order, the shape's drawing and each way back's icon, then the fret (up the neck, said with it). A scale as the stage says it: its box and pattern, then its key. -->
          <td
            >{#if record.kind === 'spider' && pattern}<span class="facts run-walk"
                ><span
                  ><b>{spaced(pattern.order)}</b>{#if !onOneString(pattern.strings)}{' '}<ShapeMark strings={pattern.strings} /><span class="sr-only"
                      >{shapeName(pattern.strings) ?? 'custom shape'}</span
                    >{/if}{#each waysBack(pattern) as { icon, name, title } (icon)}{' '}<span class="way-mark" {title}
                      ><Icon name={icon} /><span class="sr-only">{name}</span></span
                    >{/each}</span
                >{' '}<span>{pattern.upTheNeck ? 'up the neck from ' : ''}fret <b>{record.fret}</b></span>{#if record.repeats}{' '}<span
                    ><b>{record.repeats}×</b> through</span
                  >{/if}</span
              >{:else if record.kind === 'scale'}<span class="facts run-walk"
                ><span><b>Box {record.box}</b> {SCALE_PATTERN_NAMES[record.pattern]}</span>{' '}<span><b>{record.key}</b> major</span>{#if record.repeats}{' '}<span
                    ><b>{record.repeats}×</b> through</span
                  >{/if}</span
              >{/if}</td
          >
          <td><b>{record.notes}</b></td>
          <td class="num"><b>{record.bpm}</b>{' '}<span class="run-unit">bpm</span></td>
          <td class="num run-score" title="{summary.good} of {summary.notes} notes right and in time">{percent(summary.good / summary.notes)}</td>
        </tr>
        <!-- The strip is drawn for the eye only, so with no remark the row says nothing: a screen reader skips it. -->
        <tr class="run-more" aria-hidden={remarks.length ? undefined : true}>
          <td colspan="5">
            <div class="run-line">
              {#if repeated}
                <div class="repeat-stack" style:--columns={repeated.repeats[0].notes.length} aria-hidden="true">
                  {#each repeated.repeats as repeat (repeat.i)}<RepeatStrip
                      {repeat}
                      columns={repeated.repeats[0].notes.length}
                      {grades}
                      title={(i) => tickTitle(i, grades[i], record.offsets[i])}
                    />{/each}
                </div>
              {:else}
                <ol class="run-strip drill-strip" aria-hidden="true">
                  {#each grades as grade, i (i)}<li class={grade} title={tickTitle(i, grade, record.offsets[i])}></li>{/each}
                </ol>
              {/if}
              {#if remarks.length}<span class="facts"
                  >{#each remarks as remark, i (i)}{i ? ' ' : ''}<span>{#if remark === 'clean'}<Check />{/if}{remark}</span>{/each}</span
                >{/if}
            </div>
          </td>
        </tr>
      </tbody>
    {/each}
  </table>
</div>
