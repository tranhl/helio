<!--
  The Rhythm view's History card: totals, the trend of strums on the beat, and recent runs, each
  strum a dot coloured as the results colour it, from the runs saved in this browser.
-->
<script lang="ts">
  import { chordOf } from '../../common/chords/chords.ts';
  import { formatTotal, formatWhen, percent } from '../../common/format.ts';
  import { gradeStrum } from '../rhythm.ts';
  import { strumTitle } from '../text.ts';
  import { RECENT, historyTotals, runSummary } from './history.ts';
  import { rhythmHistory } from './history.svelte.ts';
  import { downloadEverything } from '../../app/export.svelte.ts';
  import RhythmKey from '../RhythmKey.svelte';
  import TrendChart from '../../trainer/history/TrendChart.svelte';
  import Button from '../../ui/Button.svelte';

  const RECENT_RUNS = 8;
  const TREND_RUNS = 30;

  const runs = $derived(rhythmHistory.runs);
  const hasRuns = $derived(runs.length > 0);
  const totals = $derived(historyTotals(runs));

  const recent = $derived(
    runs
      .slice(-RECENT_RUNS)
      .reverse()
      .map((record) => {
        const bits = [record.progression, record.pattern, `${record.bpm} bpm`];
        if (!record.complete) bits.push('stopped early');
        // Commas between them: a pattern's label has its own dots (D · DU · UDU).
        return { record, summary: runSummary(record), meta: bits.filter(Boolean).join(', ') };
      }),
  );

  // The trend: each run's share of strums on the beat.
  const trend = $derived(
    runs
      .map((record) => ({ record, summary: runSummary(record) }))
      .filter(({ summary }) => summary.onBeat !== null)
      .slice(-TREND_RUNS)
      .map(({ record, summary }) => ({
        value: percent(summary.onBeat),
        height: summary.onBeat ?? 0, // every run here has one (see the filter)
        label: 'on the beat',
        facts: [`${summary.clean}/${summary.bars} clean bars`, formatWhen(record.started), `${record.bpm} bpm`],
      })),
  );

  const dotTitle = (bar: number, chordId: string, offset: number | null) => `Bar ${bar + 1}, ${chordOf(chordId).name}, ${strumTitle(offset)}`;

  function clearRuns() {
    const ok = window.confirm('Delete all saved Rhythm runs from this browser? Your Chords history, your Drills runs and your settings are kept. This can’t be undone.');
    if (ok) rhythmHistory.clear();
  }
</script>

<section class="card runs-card rhythm-history" aria-labelledby="rhythmHistoryHeading">
  <div class="card-head">
    <h2 id="rhythmHistoryHeading">History</h2>
    <div class="card-actions" id="rhythmHistoryActions" hidden={!hasRuns}>
      <RhythmKey id="rhythmHistoryLegend" />
      <Button variant="ghost" small id="rhythmHistoryExport" onclick={downloadEverything}>Export</Button>
      <Button variant="ghost" small id="rhythmHistoryClear" onclick={clearRuns}>Clear</Button>
    </div>
  </div>
  <p class="hint" id="rhythmHistoryEmpty" hidden={hasRuns}>No runs yet.</p>
  <div class="runs-body" id="rhythmHistoryBody" hidden={!hasRuns}>
    <div class="score-stats">
      <div class="stat"><span class="stat-value" id="rhythmHistoryRuns">{totals.runs}</span><span class="stat-label">Runs</span></div>
      <div class="stat"><span class="stat-value" id="rhythmHistoryTime">{formatTotal(totals.seconds)}</span><span class="stat-label">Time practised</span></div>
      <div class="stat">
        <span class="stat-value" id="rhythmHistoryOnBeat">{percent(totals.onBeat)}</span><span class="stat-label">On the beat, last {RECENT} runs</span>
      </div>
      <div class="stat">
        <span class="stat-value" id="rhythmHistoryClean">{percent(totals.clean)}</span><span class="stat-label">Clean bars, last {RECENT} runs</span>
      </div>
    </div>

    <TrendChart id="rhythmHistoryTrend" caption="Strums on the beat per run" axis={['100%', '50%', '0%']} columns={trend} />

    <div>
      <h3 class="sub-head">Recent runs</h3>
      <ol class="run-list" id="rhythmHistoryList">
        {#each recent as { record, summary, meta } (record)}
          <li class="run-item">
            <div class="run-main"><span class="run-when">{formatWhen(record.started)}</span><span class="run-meta">{meta}</span></div>
            <ol class="rhythm-strip" aria-hidden="true">
              {#each record.bars as bar, b (b)}
                <li>
                  {#each bar.offsets as offset, j (j)}<span class="dot {gradeStrum(offset)}" title={dotTitle(b, bar.chordId, offset)}></span>{/each}
                </li>
              {/each}
            </ol>
            <span class="run-score" title="{summary.tight + summary.close} of {summary.planned} strums on the beat, {summary.clean}/{summary.bars} bars clean"
              >{percent(summary.onBeat)}</span
            >
          </li>
        {/each}
      </ol>
    </div>
  </div>
</section>
