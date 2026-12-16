<!-- The History card's recent runs: a run's figures under the headings, then a tick for each chord and any remark. -->
<script lang="ts">
  import { chordLabel, chordOf } from '../../../common/chords/chords.ts';
  import { formatClock, formatSeconds, formatWhen, percent, runSetup } from '../../../common/format.ts';
  import { runSummary } from '../history.ts';
  import { history } from '../history.svelte.ts';
  import type { Result } from '../../attempt.types.ts';
  import type { RunRecord } from '../history.types.ts';

  const RECENT_RUNS = 8;
  const RESULT_LABEL: Record<Result, string> = { correct: 'right', slow: 'too slow', wrong: 'wrong', buzz: 'buzzing', silent: 'nothing heard', skipped: 'skipped' };
  // After the count of chords: "12 shuffled".
  const ORDER_LABEL: Record<string, string | undefined> = { random: 'shuffled', sequential: 'in order', focus: 'focus' };

  const runs = $derived(history.runs);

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

  const tick = (record: RunRecord, i: number) => {
    const result = record.results[i];
    const time = record.times[i] === null ? '' : `, ${formatSeconds(record.times[i])}`;
    return { result, title: `${chordLabel(chordOf(record.chords[i]))}: ${result ? RESULT_LABEL[result] : 'not scored'}${time}` };
  };
</script>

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
