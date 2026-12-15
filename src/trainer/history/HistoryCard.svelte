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
  import Legend from '../../ui/Legend.svelte';
  import TrendChart from './TrendChart.svelte';
  import Button from '../../ui/Button.svelte';
  import type { LegendGroup } from '../../ui/legend.types.ts';
  import type { Result } from '../attempt.types.ts';
  import type { RunRecord } from './history.types.ts';
  import type { CardStatus } from './spaced.types.ts';

  const RECENT_RUNS = 8;
  const TREND_RUNS = 30;
  const RESULT_LABEL: Record<Result, string> = { correct: 'right', slow: 'too slow', wrong: 'wrong', buzz: 'buzzing', silent: 'nothing heard', skipped: 'skipped' };
  const STATUS_LABEL: Record<CardStatus, string> = { missed: 'Needs work', learning: 'Learning', solid: 'Solid', new: 'Not scored yet' };
  // After the count of chords: "12 shuffled".
  const ORDER_LABEL: Record<string, string | undefined> = { random: 'shuffled', sequential: 'in order', focus: 'focus' };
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
        const order = record.mode === 'practice' ? null : (ORDER_LABEL[record.order] ?? record.order);
        const remarks: string[] = [];
        if (!record.hard) remarks.push('no buzz check');
        if (!record.complete && record.planned) remarks.push('stopped early');
        return { record, summary, setup: runSetup(record), order, remarks };
      }),
  );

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
    const ok = window.confirm('Delete all saved Chords runs and chord progress from this browser? Your settings, your Rhythm runs and your Drills runs are kept. This can’t be undone.');
    if (ok) history.clear();
  }
</script>

<section class="card runs-card" aria-labelledby="runsHeading">
  <div class="card-head">
    <h2 id="runsHeading">History</h2>
    <div class="card-actions" id="historyActions" hidden={!hasRuns && !hasCards}>
      <Legend id="historyLegend" groups={LEGEND} />
      <Button variant="ghost" small id="exportHistory" onclick={downloadEverything}>Export</Button>
      <Button variant="ghost" small id="clearHistory" onclick={clearHistory}>Clear</Button>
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
        <h3 class="sub-head" id="runListHeading">Recent runs</h3>
        <!-- A run a group of two rows: its figures under the headings, then how each chord went and any remark. On a phone each run stacks, its figures as facts. -->
        <table class="run-table" id="runList" aria-labelledby="runListHeading">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Chords</th>
              <th scope="col">Mode</th>
              <th scope="col" class="num">Per change</th>
              <th scope="col" class="num">Accuracy</th>
            </tr>
          </thead>
          {#each recent as { record, summary, setup, order, remarks } (record)}
            <tbody>
              <tr class="run-figures">
                <td class="run-when">{formatWhen(record.started)}</td>
                <td><b>{summary.played}</b>{' '}<span class="run-unit">chord{summary.played === 1 ? '' : 's'}</span>{order ? ` ${order}` : ''}</td>
                <td>{setup.mode}{#if setup.limit}{' '}<b>{setup.limit}</b>{/if}</td>
                <td class="num"
                  >{#if summary.averageTime === null}–{:else}<b>{formatSeconds(summary.averageTime)}</b>{' '}<span class="run-unit">per change</span>{/if}</td
                >
                <td class="num run-score" title={summary.scored ? `${summary.correct} of ${summary.scored} right` : 'Not scored'}
                  >{summary.scored ? percent(summary.accuracy) : formatClock(record.seconds)}</td
                >
              </tr>
              <!-- The strip is drawn for the eye only, so with no remark the row says nothing: a screen reader skips it. -->
              <tr class="run-more" aria-hidden={remarks.length ? undefined : true}>
                <td colspan="5">
                  <div class="run-line">
                    <ol class="run-strip" aria-hidden="true">
                      {#each record.chords as _, i (i)}
                        {@const t = tick(record, i)}
                        <li class={t.result ?? 'unscored'} title={t.title}></li>
                      {/each}
                    </ol>
                    {#each remarks as remark, i (i)}{i ? ' ' : ''}<span>{remark}</span>{/each}
                  </div>
                </td>
              </tr>
            </tbody>
          {/each}
        </table>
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
