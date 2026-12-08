<!--
  The History card: totals, the trend of change times, recent runs and how each chord is coming
  along, from the runs and spaced-repetition cards saved in this browser.
-->
<script lang="ts">
  import { CHORD_MAP, chordLabel, chordOf } from '../../common/chords/chords.ts';
  import { formatClock, formatSeconds, formatTotal, formatWhen, percent, runSetup } from '../../common/format.ts';
  import { historyTotals, runSummary } from './history.ts';
  import { averageTime, cardStatus } from './spaced.ts';
  import { history } from './history.svelte.ts';
  import { downloadEverything } from '../../app/export.svelte.ts';
  import { runChordIds } from '../../settings/settings.svelte.ts';
  import Legend from '../../common/Legend.svelte';
  import TrendChart from './TrendChart.svelte';
  import type { LegendGroup } from '../../common/legend.types.ts';
  import type { Result } from '../attempt.types.ts';
  import type { RunRecord } from './history.types.ts';
  import type { CardStatus } from './spaced.types.ts';

  const RECENT_RUNS = 8;
  const TREND_RUNS = 30;
  const RESULT_LABEL: Record<Result, string> = { correct: 'right', slow: 'too slow', wrong: 'wrong', buzz: 'buzzing', silent: 'nothing heard', skipped: 'skipped' };
  const STATUS_LABEL: Record<CardStatus, string> = { missed: 'Needs work', learning: 'Learning', solid: 'Solid', new: 'Not scored yet' };
  const ORDER_LABEL: Record<string, string | undefined> = { random: 'Shuffle', sequential: 'In order', focus: 'Focus' };
  const RANK: Record<CardStatus, number> = { missed: 0, learning: 1, new: 2, solid: 3 };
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

  const recent = $derived(
    runs
      .slice(-RECENT_RUNS)
      .reverse()
      .map((record) => {
        const summary = runSummary(record);
        const bits = [`${summary.played} chord${summary.played === 1 ? '' : 's'}`, runSetup(record)];
        if (record.mode !== 'practice') bits.push(ORDER_LABEL[record.order] ?? record.order);
        if (summary.averageTime !== null) bits.push(`${formatSeconds(summary.averageTime)} per change`);
        if (!record.hard) bits.push('no buzz check');
        if (!record.complete && record.planned) bits.push('stopped early');
        return { record, summary, meta: bits.join(' · ') };
      }),
  );

  // The trend: each timed run's average change time, against whole seconds, at least 2.
  const timed = $derived(runs.filter((r) => runSummary(r).averageTime !== null).slice(-TREND_RUNS));
  const top = $derived(timed.length < 2 ? 2 : Math.max(2, Math.ceil(Math.max(...timed.map((r) => runSummary(r).averageTime ?? 0)))));
  const trend = $derived(
    timed.map((record) => {
      const summary = runSummary(record);
      const value = summary.averageTime ?? 0; // every run here has one (see timed)
      return {
        value: formatSeconds(value),
        height: value / top,
        detail: `per change · ${summary.correct}/${summary.scored} right · ${formatWhen(record.started)} · ${runSetup(record)}`,
      };
    }),
  );

  const inRun = $derived(new Set(runChordIds()));
  /** Every chord that has been scored or is being practised, weakest first. */
  const progress = $derived(
    !hasRuns
      ? []
      : [...CHORD_MAP.keys()]
      .filter((id) => cards[id] || inRun.has(id))
      .sort((a, b) => RANK[cardStatus(cards[a])] - RANK[cardStatus(cards[b])] || (cards[a]?.ease ?? 9) - (cards[b]?.ease ?? 9))
      .map((id) => {
        const card = cards[id];
        const status = cardStatus(card);
        const time = averageTime(card);
        const title = card?.seen
          ? `${STATUS_LABEL[status]}: ${card.correct} of ${card.seen} right overall, ${card.reps} in a row now` +
            (time === null ? '' : `; ${formatSeconds(time)} per change on average`)
          : STATUS_LABEL[status];
        return { id, status, time, title };
      }),
  );

  const tick = (record: RunRecord, i: number) => {
    const result = record.results[i];
    const time = record.times[i] === null ? '' : `, ${formatSeconds(record.times[i])}`;
    return { result, title: `${chordLabel(chordOf(record.chords[i]))}: ${result ? RESULT_LABEL[result] : 'not scored'}${time}` };
  };

  function clearHistory() {
    const ok = window.confirm('Delete all saved Chords runs and chord progress from this browser? Your settings and your Rhythm runs are kept. This can’t be undone.');
    if (ok) history.clear();
  }
</script>

<section class="card runs-card" aria-labelledby="runsHeading">
  <div class="card-head">
    <h2 id="runsHeading">History</h2>
    <div class="card-actions" id="historyActions" hidden={!hasRuns && !hasCards}>
      <Legend id="historyLegend" groups={LEGEND} />
      <button type="button" class="btn ghost small" id="exportHistory" onclick={downloadEverything}>Export</button>
      <button type="button" class="btn ghost small" id="clearHistory" onclick={clearHistory}>Clear</button>
    </div>
  </div>
  <p class="hint" id="historyEmpty" hidden={hasRuns}>No runs yet.</p>
  <div class="runs-body" id="historyBody" hidden={!hasRuns}>
      <div class="score-stats">
        <div class="stat"><span class="stat-value" id="totalRuns">{totals.runs}</span><span class="stat-label">Runs</span></div>
        <div class="stat"><span class="stat-value" id="totalTime">{formatTotal(totals.seconds)}</span><span class="stat-label">Time practised</span></div>
        <div class="stat"><span class="stat-value" id="totalChords">{totals.chords}</span><span class="stat-label">Chords played</span></div>
        <div class="stat">
          <span class="stat-value" id="recentAccuracy">{percent(totals.recentAccuracy)}</span><span class="stat-label">Accuracy, last 10 runs</span>
        </div>
      </div>

      <TrendChart id="trend" caption="Average change time per run" axis={[`${top} s`, `${top / 2} s`, '0 s']} columns={trend} />

      <div>
        <h3 class="sub-head">Recent runs</h3>
        <ol class="run-list" id="runList">
          {#each recent as { record, summary, meta } (record)}
            <li class="run-item">
              <div class="run-main"><span class="run-when">{formatWhen(record.started)}</span><span class="run-meta">{meta}</span></div>
              <ol class="run-strip" aria-hidden="true">
                {#each record.chords as _, i (i)}
                  {@const t = tick(record, i)}
                  <li class={t.result ?? 'unscored'} title={t.title}></li>
                {/each}
              </ol>
              <span class="run-score" title={summary.scored ? `${summary.correct} of ${summary.scored} right` : 'Not scored'}
                >{summary.scored ? percent(summary.accuracy) : formatClock(record.seconds)}</span
              >
            </li>
          {/each}
        </ol>
      </div>

      <div id="chordProgressWrap" hidden={!hasCards}>
        <h3 class="sub-head">Chords</h3>
        <ul class="chord-progress" id="chordProgress">
          {#each progress as chord (chord.id)}
            <li class="progress-chip {chord.status}" title={chord.title}>
              <span class="key {chord.status}"></span><strong>{chordLabel(chordOf(chord.id))}</strong><span
                >{chord.time === null ? '–' : formatSeconds(chord.time)}</span
              >
            </li>
          {/each}
        </ul>
      </div>
  </div>
</section>
