<!--
  The Drills view's History card: totals, the trend of notes right and in time, and recent runs
  (RecentRuns), each note a tick coloured as the stage colours it, from the spider walks and
  scales saved in this browser.
-->
<script lang="ts">
  import { formatTotal, formatWhen, percent } from '../../common/format.ts';
  import { CLEAN_RULE, TIMING } from '../../today/run-key/run-key.ts';
  import { RECENT, historyTotals, runSummary } from './history.ts';
  import { drillHistory } from './history.svelte.ts';
  import { downloadEverything } from '../../app/export.svelte.ts';
  import Legend from '../../ui/legend/Legend.svelte';
  import RecentRuns from './recent-runs/RecentRuns.svelte';
  import TrendChart from '../../ui/trend-chart/TrendChart.svelte';
  import Button from '../../ui/button/Button.svelte';
  import Stat from '../../ui/stat/Stat.svelte';
  import Card from '../../ui/card/Card.svelte';

  const TREND_RUNS = 30;

  const runs = $derived(drillHistory.runs);
  const hasRuns = $derived(runs.length > 0);
  const totals = $derived(historyTotals(runs));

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

  function clearRuns() {
    const ok = window.confirm(
      'Delete all saved Drills runs from this browser? Your tempo ladders, your settings and your Chords and Rhythm history are kept. This can’t be undone.',
    );
    if (ok) drillHistory.clear();
  }
</script>

<Card class="runs-card drills-history" aria-labelledby="drillsHistoryHeading">
  <!-- The Legend on the heading's line, at its right, at any width: Export and Clear after it, or under it on a phone. -->
  {#snippet head()}
    <h2 id="drillsHistoryHeading">History</h2>
    {#if hasRuns}<Legend id="drillsHistoryLegend" groups={[TIMING]}>{CLEAN_RULE}</Legend>{/if}
    <div class="card-actions" id="drillsHistoryActions" hidden={!hasRuns}>
      <Button variant="ghost" small id="drillsHistoryExport" onclick={downloadEverything}>Export</Button>
      <Button variant="ghost" small id="drillsHistoryClear" onclick={clearRuns}>Clear</Button>
    </div>
  {/snippet}
  <p class="hint" id="drillsHistoryEmpty" hidden={hasRuns}>No runs yet.</p>
  <div class="runs-body" id="drillsHistoryBody" hidden={!hasRuns}>
    <div class="score-stats">
      <Stat id="drillsHistoryRuns" value={totals.runs} label="Runs" />
      <Stat id="drillsHistoryTime" value={formatTotal(totals.seconds)} label="Time practised" />
      <Stat id="drillsHistoryGood" value={percent(totals.good)} label="Right & in time, last {RECENT} runs" />
      <Stat id="drillsHistoryClean" value={percent(totals.clean)} label="Clean runs, last {RECENT} runs" />
    </div>

    <TrendChart id="drillsHistoryTrend" caption="Notes right and in time per run" axis={['100%', '50%', '0%']} columns={trend} />

    <RecentRuns />
  </div>
</Card>
