<!--
  The History card: totals, the trend of change times, recent runs (RecentRuns) and how each chord
  is coming along (ChordProgress), from the runs and spaced-repetition cards saved in this browser.
-->
<script lang="ts">
  import { formatSeconds, formatTotal, formatWhen, percent, runSetup } from '../../common/format.ts';
  import { historyTotals, runSummary } from './history.ts';
  import { history } from './history.svelte.ts';
  import { downloadEverything } from '../../app/export.svelte.ts';
  import { STATUS_LABEL } from './chord-progress/chord-progress.ts';
  import ChordProgress from './chord-progress/ChordProgress.svelte';
  import RecentRuns from './recent-runs/RecentRuns.svelte';
  import Legend from '../../ui/legend/Legend.svelte';
  import TrendChart from '../../ui/trend-chart/TrendChart.svelte';
  import Button from '../../ui/button/Button.svelte';
  import Stat from '../../ui/stat/Stat.svelte';
  import Card from '../../ui/card/Card.svelte';
  import type { LegendGroup } from '../../ui/legend/legend.types.ts';

  const TREND_RUNS = 30;
  /** The ticks of a run's strip, then the squares of the chords' chips. */
  const LEGEND: LegendGroup[] = [
    {
      label: 'Recent runs',
      items: [
        { swatch: 'tick correct', text: 'Right' },
        { swatch: 'tick wrong', text: 'Wrong' },
        { swatch: 'tick buzz', text: 'Buzzing or too slow' },
        { swatch: 'tick silent', text: 'Nothing heard or skipped' },
        { swatch: 'tick', text: 'Not scored' },
      ],
    },
    {
      label: 'Chords',
      items: (['missed', 'learning', 'solid', 'new'] as const).map((status) => ({ swatch: `key ${status}`, text: STATUS_LABEL[status] })),
    },
  ];

  const runs = $derived(history.runs);
  const cards = $derived(history.cards);
  const hasRuns = $derived(runs.length > 0);
  const hasCards = $derived(Object.keys(cards).length > 0);
  const totals = $derived(historyTotals(runs));

  // The trend: each timed run's average change time, against whole seconds, at least 2.
  const timed = $derived(runs.filter((r) => runSummary(r).averageTime !== null).slice(-TREND_RUNS));
  const top = $derived(timed.length < 2 ? 2 : Math.max(2, Math.ceil(Math.max(...timed.map((r) => runSummary(r).averageTime ?? 0)))));
  const trend = $derived(
    timed.map((record) => {
      const summary = runSummary(record);
      const value = summary.averageTime ?? 0; // every run here has one (see timed)
      const { mode, limit } = runSetup(record);
      return {
        value: formatSeconds(value),
        label: 'per change',
        height: value / top,
        facts: [`${summary.correct}/${summary.scored} right`, formatWhen(record.started), limit ? `${mode} ${limit}` : mode],
      };
    }),
  );

  function clearHistory() {
    const ok = window.confirm('Delete all saved Chords runs and chord progress from this browser? Your settings, your Rhythm runs and your Drills runs are kept. This can’t be undone.');
    if (ok) history.clear();
  }
</script>

<Card class="runs-card" aria-labelledby="runsHeading">
  {#snippet head()}
    <h2 id="runsHeading">History</h2>
    <div class="card-actions" id="historyActions" hidden={!hasRuns && !hasCards}>
      <Legend id="historyLegend" groups={LEGEND} />
      <Button variant="ghost" small id="exportHistory" onclick={downloadEverything}>Export</Button>
      <Button variant="ghost" small id="clearHistory" onclick={clearHistory}>Clear</Button>
    </div>
  {/snippet}
  <p class="hint" id="historyEmpty" hidden={hasRuns}>No runs yet.</p>
  <div class="runs-body" id="historyBody" hidden={!hasRuns}>
      <div class="score-stats">
        <Stat id="totalRuns" value={totals.runs} label="Runs" />
        <Stat id="totalTime" value={formatTotal(totals.seconds)} label="Time practised" />
        <Stat id="totalChords" value={totals.chords} label="Chords played" />
        <Stat id="recentAccuracy" value={percent(totals.recentAccuracy)} label="Accuracy, last 10 runs" />
      </div>

      <TrendChart id="trend" caption="Average change time per run" axis={[`${top} s`, `${top / 2} s`, '0 s']} columns={trend} />

      <RecentRuns />

      <ChordProgress />
  </div>
</Card>
