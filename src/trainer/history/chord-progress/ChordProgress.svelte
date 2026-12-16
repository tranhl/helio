<!-- The History card's chords: each scored or being practised, slowest first as Practice weighs them, with its status and its change time lately. -->
<script lang="ts">
  import { CHORD_MAP, chordLabel, chordOf } from '../../../common/chords/chords.ts';
  import { formatSeconds } from '../../../common/format.ts';
  import { averageTime, cardStatus } from '../cards.ts';
  import { isSlow, lately, slowness } from '../lately.ts';
  import { history } from '../history.svelte.ts';
  import { runChordIds } from '../../../settings/settings.svelte.ts';
  import { STATUS_LABEL } from './chord-progress.ts';

  const cards = $derived(history.cards);
  const recent = $derived(lately(history.runs));
  const hasRuns = $derived(history.runs.length > 0);
  const hasCards = $derived(Object.keys(cards).length > 0);

  const inRun = $derived(new Set(runChordIds()));
  const slownessOf = (id: string) => slowness(recent.get(id), 0);
  /** Every chord that has been scored or is being practised, slowest first; those never played come last. */
  const progress = $derived(
    !hasRuns
      ? []
      : [...CHORD_MAP.keys()]
      .filter((id) => cards[id] || inRun.has(id))
      .sort((a, b) => slownessOf(b) - slownessOf(a))
      .map((id) => {
        const card = cards[id];
        const time = recent.get(id)?.seconds ?? null;
        const status = cardStatus(card, isSlow(time, recent));
        const average = averageTime(card);
        const title = card?.seen
          ? `${STATUS_LABEL[status]}: ${card.correct} of ${card.seen} right overall, ${card.reps} in a row now` +
            (time === null ? '' : `; ${formatSeconds(time)} a change lately`) +
            (average === null ? '' : `, ${formatSeconds(average)} on average`)
          : STATUS_LABEL[status];
        return { id, status, time, title };
      }),
  );
</script>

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
