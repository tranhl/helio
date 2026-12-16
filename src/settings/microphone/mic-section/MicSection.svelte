<!-- Settings' microphone section (see microphone.css): whether the app is listening; with the microphone off, why and the way to turn it on; on, its input, level and noise gate. -->
<script lang="ts">
  import { audio } from '../../../common/audio/audio.svelte.ts';
  import { mic } from '../../../common/audio/mic.svelte.ts';
  import MicControls from '../mic-controls/MicControls.svelte';
  import MicStatus from '../mic-status/MicStatus.svelte';
  import Badge from '../../../ui/badge/Badge.svelte';

  const on = $derived(mic.state === 'on');
  const badge = $derived(on ? (audio.running ? 'Listening' : 'Paused') : mic.state === 'pending' ? 'Asking…' : 'Off');
</script>

<section class="modal-section" aria-labelledby="micHeading">
  <div class="card-head">
    <h3 class="sub-head" id="micHeading">Microphone</h3>
    <Badge on={on && audio.running} id="micBadge">{badge}</Badge>
  </div>

  <MicStatus prefix="mic" class="mic-off">
    <p class="hint">Audio never leaves this device.</p>
  </MicStatus>

  <div id="micOn" hidden={!on}>
    <MicControls prefix="mic" />
  </div>
</section>
