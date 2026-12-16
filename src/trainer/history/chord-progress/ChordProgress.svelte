<!-- The History card's chords: each scored or being practised, weakest first, with its status and average change time. -->
<script lang="ts">
  import { CHORD_MAP, chordLabel, chordOf } from '../../../common/chords/chords.ts';
  import { formatSeconds } from '../../../common/format.ts';
  import { averageTime, cardStatus } from '../spaced.ts';
  import { history } from '../history.svelte.ts';
  import { runChordIds } from '../../../settings/settings.svelte.ts';
  import { STATUS_LABEL } from './chord-progress.ts';
  import type { CardStatus } from '../spaced.types.ts';

  const RANK: Record<CardStatus, number> = { missed: 0, learning: 1, new: 2, solid: 3 };

  const cards = $derived(history.cards);
  const hasRuns = $derived(history.runs.length > 0);
  const hasCards = $derived(Object.keys(cards).length > 0);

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
