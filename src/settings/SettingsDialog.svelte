<!--
  The Settings dialog (the gear, top right): the microphone (its input, level and noise gate,
  MicSection); the sound cues' volume; timing (the offset notes are timed by, set by hand or by
  playing, TimingSection); keeping the screen awake; chord detection (what it hears, then how
  strictly it judges, how quickly readings follow the sound, and the guitar's tone, DetectSection);
  buzz detection (BuzzSection); and the intro again. On a wide screen the sections are in two
  columns, the second from chord detection on, so that all of them show at once.
-->
<script lang="ts">
  import { cue, ensureAudio } from '../common/audio/audio.svelte.ts';
  import { dialogs } from '../app/dialogs.svelte.ts';
  import { intro } from '../intro/intro.svelte.ts';
  import { settings, updateSettings } from './settings.svelte.ts';
  import { screenWake } from '../common/wake.ts';
  import Icon from '../ui/icon/Icon.svelte';
  import BuzzSection from './microphone/buzz-section/BuzzSection.svelte';
  import DetectSection from './microphone/detect-section/DetectSection.svelte';
  import MicSection from './microphone/mic-section/MicSection.svelte';
  import TimingSection from './timing/TimingSection.svelte';
  import { calibrator } from './timing/calibrator.svelte.ts';
  import Button from '../ui/button/Button.svelte';
  import Switch from '../ui/switch/Switch.svelte';
  import Row from '../ui/row/Row.svelte';
  import LinkButton from '../ui/link-button/LinkButton.svelte';

  let dialog: HTMLDialogElement;

  $effect(() => {
    if (dialogs.settings && !dialog.open) dialog.showModal();
    else if (!dialogs.settings && dialog.open) dialog.close();
  });

  // A timing calibration lasts only while Settings shows it.
  function close() {
    calibrator.stop();
    dialogs.settings = false;
  }

  // A click on the backdrop (outside the dialog's box) closes it.
  function onclick(event: MouseEvent) {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) close();
  }

  // Where the browser can't keep the screen awake, the switch is off and can't be turned on; the hint says why.
  const canKeepAwake = screenWake.supported;
  const awake = $derived(canKeepAwake && settings.keepAwake);
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog class="modal" id="settingsDialog" aria-labelledby="settingsHeading" bind:this={dialog} onclose={close} {onclick}>
  <div class="modal-head">
    <h2 id="settingsHeading">Settings</h2>
    <Button variant="ghost" icon id="settingsClose" aria-label="Close settings" onclick={close}><Icon name="cross" /></Button>
  </div>
  <div class="modal-body">
    <div class="modal-col">
      <MicSection />
      <section class="modal-section" aria-labelledby="soundHeading">
        <h3 class="sub-head" id="soundHeading">Sound cues</h3>
        <Row label="Volume" labelId="volumeLabel">
          <input
            type="range"
            id="volume"
            aria-labelledby="volumeLabel"
            min="0"
            max="1"
            step="0.05"
            value={settings.volume}
            oninput={(e) => updateSettings({ volume: Number(e.currentTarget.value) })}
            onchange={() => {
              ensureAudio();
              cue('success'); // let the new level be heard
            }}
          />
        </Row>
      </section>
      <TimingSection />
      <section class="modal-section" aria-labelledby="screenHeading">
        <h3 class="sub-head" id="screenHeading">Screen</h3>
        <Row label="Keep awake" labelId="keepAwakeLabel">
          <Switch
            id="keepAwake"
            labelledby="keepAwakeLabel"
            describedby="keepAwakeHint"
            checked={awake}
            disabled={!canKeepAwake}
            text={awake ? 'On' : 'Off'}
            onchange={(keepAwake) => updateSettings({ keepAwake })}
          />
        </Row>
        <p class="hint" id="keepAwakeHint">
          {canKeepAwake ? 'The screen won’t dim or lock while Helio is showing.' : 'This browser can’t keep the screen awake.'}
        </p>
      </section>
    </div>
    <div class="modal-col">
      <DetectSection />
      <BuzzSection />
      <section class="modal-section">
        <LinkButton
          id="replayIntro"
          onclick={() => {
            close();
            intro.show();
          }}>Show the intro again</LinkButton
        >
      </section>
    </div>
  </div>
</dialog>
