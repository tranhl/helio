<!--
  The Rhythm view: pick a progression, a strumming pattern and a tempo, then play along with
  the metronome. Every strum is timed against its slot, and every bar's chord is checked. Laid
  out as the Chords view is: the stage, what it plays and the runs played, and beside them,
  making it your own.
-->
<script lang="ts">
  import { navigation } from '../app/navigation.svelte.ts';
  import RhythmBuild from './build/RhythmBuild.svelte';
  import RhythmControls from './controls/RhythmControls.svelte';
  import RhythmHistory from './history/RhythmHistory.svelte';
  import RhythmStage from './stage/RhythmStage.svelte';
</script>

<main class="layout rhythm-view" id="rhythmView" aria-label="Rhythm" hidden={navigation.view !== 'rhythm'}>
  <div class="main-col">
    <RhythmStage />
    <RhythmControls />
    <RhythmHistory />
  </div>
  <aside class="side-col">
    <RhythmBuild />
  </aside>
</main>
