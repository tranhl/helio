<!--
  The intro's guitar step (see intro.css): the guitar's tone, acoustic, clean electric or with
  distortion, each saying what it changes. A choice acts through the dialog (data-tone, see
  IntroDialog.svelte).
-->
<script lang="ts">
  import { settings } from '../../settings/settings.svelte.ts';
  import Button from '../../ui/button/Button.svelte';
</script>

<h2 tabindex="-1">What are you playing?</h2>
<div class="intro-choices" role="group" aria-label="Your guitar's sound">
  <button type="button" class="intro-choice" data-tone="acoustic" aria-pressed={settings.tone === 'acoustic' ? 'true' : 'false'}>
    <strong>Acoustic</strong>
    <span>Every string is checked, and chords must ring free of fret buzz.</span>
  </button>
  <button type="button" class="intro-choice" data-tone="clean" aria-pressed={settings.tone === 'clean' ? 'true' : 'false'}>
    <strong>Clean electric</strong>
    <span>The same, on an electric through a clean or lightly crunchy amp.</span>
  </button>
  <button type="button" class="intro-choice" data-tone="distorted" aria-pressed={settings.tone === 'distorted' ? 'true' : 'false'}>
    <strong>Electric with distortion</strong>
    <span
      >Distortion adds notes of its own, so the app hears fewer mistakes and can't check for buzz. Turn the gain down for the most accurate
      judging.</span
    >
  </button>
</div>
<p class="hint">You can change this later in Settings.</p>
<div class="intro-actions">
  <Button variant="ghost" data-action="back">Back</Button>
  <Button variant="primary" data-action="next">Next</Button>
</div>
