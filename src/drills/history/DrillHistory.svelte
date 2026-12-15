<!--
  The Drills view's History card: totals, the trend of notes right and in time, and recent runs,
  each note a tick coloured as the stage colours it, from the spider walks and scales saved in
  this browser.
-->
<script lang="ts">
  import { formatTotal, formatWhen, percent } from '../../common/format.ts';
  import { onOneString, readPattern, SCALE_PATTERN_NAMES, shapeName } from '../../today/exercises.ts';
  import { ms } from '../../rhythm/text.ts';
  import { CLEAN_RULE, TIMING } from '../../today/run-key.ts';
  import { waysBack } from '../drills.ts';
  import { RECENT, historyTotals, runGrades, runSummary } from './history.ts';
  import { drillHistory } from './history.svelte.ts';
  import { downloadEverything } from '../../app/export.svelte.ts';
  import Check from '../../ui/Check.svelte';
  import Icon from '../../ui/Icon.svelte';
  import Legend from '../../ui/Legend.svelte';
  import ShapeMark from '../ShapeMark.svelte';
  import TrendChart from '../../trainer/history/TrendChart.svelte';
  import Button from '../../ui/Button.svelte';
  import type { NoteGrade } from '../../today/timing.types.ts';

  const RECENT_RUNS = 8;
  const TREND_RUNS = 30;

  const runs = $derived(drillHistory.runs);
  const hasRuns = $derived(runs.length > 0);
  const totals = $derived(historyTotals(runs));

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
        return [{ record, pattern, summary, grades: runGrades(record), remarks }];
      }),
  );

  // The trend: each run's share of notes right and in time.
  const trend = $derived(
    runs.slice(-TREND_RUNS).map((record) => {
      const { good, notes } = runSummary(record);
      return {
        value: percent(good / notes),
        height: good / notes,
        label: 'right and in time',
        facts: [`${record.bpm} bpm`, formatWhen(record.started), record.notes],
      };
    }),
  );

  /** A tick's title: the note's number, and how far from its time it was heard, or what went wrong. */
  const tickTitle = (i: number, grade: NoteGrade, offset: number | null) =>
    `Note ${i + 1}, ${grade === 'wrong' ? 'wrong note' : offset === null ? 'not heard' : `${ms(offset)} ${offset < 0 ? 'early' : 'late'}`}`;

  function clearRuns() {
    const ok = window.confirm(
      'Delete all saved Drills runs from this browser? Your tempo ladders, your settings and your Chords and Rhythm history are kept. This can’t be undone.',
    );
    if (ok) drillHistory.clear();
  }
</script>

<section class="card runs-card drills-history" aria-labelledby="drillsHistoryHeading">
  <!-- The Legend on the heading's line, at its right, at any width: Export and Clear after it, or under it on a phone. -->
  <div class="card-head">
    <h2 id="drillsHistoryHeading">History</h2>
    {#if hasRuns}<Legend id="drillsHistoryLegend" groups={[TIMING]}>{CLEAN_RULE}</Legend>{/if}
    <div class="card-actions" id="drillsHistoryActions" hidden={!hasRuns}>
      <Button variant="ghost" small id="drillsHistoryExport" onclick={downloadEverything}>Export</Button>
      <Button variant="ghost" small id="drillsHistoryClear" onclick={clearRuns}>Clear</Button>
    </div>
  </div>
  <p class="hint" id="drillsHistoryEmpty" hidden={hasRuns}>No runs yet.</p>
  <div class="runs-body" id="drillsHistoryBody" hidden={!hasRuns}>
    <div class="score-stats">
      <div class="stat"><span class="stat-value" id="drillsHistoryRuns">{totals.runs}</span><span class="stat-label">Runs</span></div>
      <div class="stat"><span class="stat-value" id="drillsHistoryTime">{formatTotal(totals.seconds)}</span><span class="stat-label">Time practised</span></div>
      <div class="stat">
        <span class="stat-value" id="drillsHistoryGood">{percent(totals.good)}</span><span class="stat-label">Right &amp; in time, last {RECENT} runs</span>
      </div>
      <div class="stat">
        <span class="stat-value" id="drillsHistoryClean">{percent(totals.clean)}</span><span class="stat-label">Clean runs, last {RECENT} runs</span>
      </div>
    </div>

    <TrendChart id="drillsHistoryTrend" caption="Notes right and in time per run" axis={['100%', '50%', '0%']} columns={trend} />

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
        {#each recent as { record, pattern, summary, grades, remarks } (record)}
          <tbody>
            <tr class="run-figures">
              <td class="run-when">{formatWhen(record.started)}</td>
              <!-- A walk as a ladder's tile has it: the order, the shape's drawing and each way back's icon, then the fret (up the neck, said with it). A scale as the stage says it: its box and pattern, then its key. -->
              <td
                >{#if record.kind === 'spider' && pattern}<span class="facts run-walk"
                    ><span
                      ><b>{[...pattern.order].join(' ')}</b>{#if !onOneString(pattern.strings)}{' '}<ShapeMark strings={pattern.strings} /><span class="sr-only"
                          >{shapeName(pattern.strings) ?? 'custom shape'}</span
                        >{/if}{#each waysBack(pattern) as { icon, name, title } (icon)}{' '}<span class="way-mark" {title}
                          ><Icon name={icon} /><span class="sr-only">{name}</span></span
                        >{/each}</span
                    >{' '}<span>{pattern.upTheNeck ? 'up the neck from ' : ''}fret <b>{record.fret}</b></span></span
                  >{:else if record.kind === 'scale'}<span class="facts run-walk"
                    ><span><b>Box {record.box}</b> {SCALE_PATTERN_NAMES[record.pattern]}</span>{' '}<span><b>{record.key}</b> major</span></span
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
                  <ol class="run-strip drill-strip" aria-hidden="true">
                    {#each grades as grade, i (i)}<li class={grade} title={tickTitle(i, grade, record.offsets[i])}></li>{/each}
                  </ol>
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
  </div>
</section>
