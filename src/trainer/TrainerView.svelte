<!--
  The Chords view: play each chord as it comes up, against the clock or at your own pace. The
  stage and the run's options, with the chords to pick from beside them, over the score and the
  runs before; on one column the chords come under the options (see .parted in trainer.css).
-->
<script lang="ts">
  import { navigation } from '../app/navigation.svelte.ts';
  import BarrePool from './setup/barre-pool/BarrePool.svelte';
  import ChordPool from './setup/chord-pool/ChordPool.svelte';
  import HistoryCard from './history/HistoryCard.svelte';
  import RunOptions from './setup/run-options/RunOptions.svelte';
  import ScoreCard from './score/ScoreCard.svelte';
  import Stage from './stage/Stage.svelte';
</script>

<main class="layout parted" id="trainerView" aria-label="Chords" hidden={navigation.view !== 'trainer'}>
  <div class="main-col main-head">
    <Stage />
    <RunOptions />
  </div>

  <aside class="side-col">
    <ChordPool />
    <BarrePool />
  </aside>

  <div class="main-col main-rest">
    <ScoreCard />
    <HistoryCard />
  </div>
</main>
