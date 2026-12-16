<!--
  The intro's microphone step (see intro.css): why the app needs it, the button that asks for it,
  then what came of asking: waiting, on with its controls and whether a strum was heard, or failed.
  Its buttons act through the dialog (data-action, see IntroDialog.svelte).
-->
<script lang="ts">
  import { intro } from '../intro.svelte.ts';
  import { mic } from '../../common/audio/mic.svelte.ts';
  import Check from '../../ui/check/Check.svelte';
  import MicControls from '../../settings/microphone/mic-controls/MicControls.svelte';
  import Button from '../../ui/button/Button.svelte';

  const on = $derived(mic.state === 'on');
</script>

<svg class="intro-art mic-art" viewBox="0 0 48 48" aria-hidden="true">
  <rect x="17" y="6" width="14" height="24" rx="7" />
  <path d="M11 22a13 13 0 0 0 26 0M24 35v7M17 42h14" />
</svg>
<h2 tabindex="-1">Let it hear you</h2>
<p class="intro-lead">
  Helio needs your microphone to hear your guitar. The sound is analysed right here on your device: nothing is recorded, uploaded or kept.
</p>
<ul class="intro-tips">
  <li>Your phone's or laptop's built-in mic works well. Keep it near the guitar.</li>
  <li>Bluetooth headsets usually miss the high sounds that reveal fret buzz.</li>
</ul>
<div class="intro-mic" id="introMic" aria-live="polite">
  <div data-mic="off" hidden={mic.state !== 'off'}>
    <Button variant="primary" data-action="mic">Turn on the microphone</Button>
    <p class="hint">Your browser will ask for permission.</p>
  </div>
  <div data-mic="pending" hidden={mic.state !== 'pending'}>
    <p><span class="intro-spinner" aria-hidden="true"></span>Waiting for your answer. Look for the prompt from your browser.</p>
  </div>
  <div data-mic="on" hidden={!on}>
    <p class="intro-ok"><Check />The microphone is on.</p>
    <MicControls prefix="intro" />
    <p class="hint" class:intro-ok={intro.heard} id="introHeard">
      {#if intro.heard}<Check />Heard you. Sounds good.{:else}Give the guitar a strum to check it hears you.{/if}
    </p>
  </div>
  <div data-mic="failed" hidden={mic.state !== 'failed'}>
    <p class="error" id="introMicError">{mic.error}</p>
    <Button data-action="mic" id="introMicRetry">Try again</Button>
  </div>
</div>
<div class="intro-actions">
  <Button variant="ghost" data-action="back">Back</Button>
  <Button data-action="next" id="introMicLater" hidden={on}>Not now</Button>
  <Button variant="primary" data-action="next" id="introMicNext" hidden={!on}>Next</Button>
</div>
