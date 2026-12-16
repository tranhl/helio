<!-- The score for the run in progress: accuracy, streaks, average change time, the latest chords and the ones that need work. -->
<script lang="ts">
  import { chordLabel, chordOf } from '../../common/chords/chords.ts';
  import { formatSeconds } from '../../common/format.ts';
  import { trainer } from '../trainer.svelte.ts';
  import { verdictText } from '../stage/verdict.ts';
  import Stat from '../../ui/stat/Stat.svelte';
  import Card from '../../ui/card/Card.svelte';

  const score = trainer.score;
  const name = (id: string) => chordLabel(chordOf(id));
</script>

<Card class="score" id="score" aria-labelledby="scoreHeading">
  {#snippet head()}
    <h2 id="scoreHeading">This run</h2>
  {/snippet}
  <div class="score-stats">
    <Stat id="scoreAccuracy" value={score.total ? `${Math.round((100 * score.correct) / score.total)}%` : '–'} label="Accuracy" />
    <Stat id="scoreCorrect" value="{score.correct}/{score.total}" label="Correct" />
    <Stat id="scoreStreak" value={score.streak} label="Streak" />
    <Stat id="scoreBest" value={score.best} label="Best streak" />
    <Stat id="scoreTime" value={score.averageTime === null ? '–' : formatSeconds(score.averageTime)} label="Avg change" />
  </div>
  <ol class="history" id="history" aria-label="Recent chords">
    {#each score.latest as verdict, i (i)}
      <li class={verdict.result} title={verdictText(verdict)}>{name(verdict.chordId)}</li>
    {/each}
  </ol>
  <div class="trouble" id="trouble">
    {#if score.trouble.length}
      <span>Needs work</span>{#each score.trouble as [id, entry] (id)}<span class="trouble-item"><strong>{name(id)}</strong>{entry.correct}/{entry.attempts}</span>{/each}
    {/if}
  </div>
</Card>
