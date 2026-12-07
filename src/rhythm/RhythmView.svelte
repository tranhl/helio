<!--
  The Rhythm view: pick a progression, a strumming pattern and a tempo, then play along with
  the metronome. Every strum is timed against its slot, and every bar's chord is checked. Laid
  out as the Chords view is: the stage and what it plays, and beside them, making it your own.
-->
<script lang="ts">
  import { navigation } from '../app/navigation.svelte.ts';
  import RhythmBuild from './RhythmBuild.svelte';
  import RhythmControls from './RhythmControls.svelte';
  import RhythmStage from './RhythmStage.svelte';
</script>

<main class="layout rhythm-view" id="rhythmView" aria-label="Rhythm" hidden={navigation.view !== 'rhythm'}>
  <div class="main-col">
    <RhythmStage />
    <RhythmControls />
  </div>
  <aside class="side-col">
    <RhythmBuild />
  </aside>
</main>
