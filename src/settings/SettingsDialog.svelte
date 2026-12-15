<!--
  The Settings dialog (the gear, top right): the microphone (its input, level and noise gate); the sound
  cues' volume; timing (the offset notes are timed by, set by hand or by playing); keeping the screen awake;
  chord detection (what it hears, then how strictly it judges, how quickly readings follow the sound,
  and the guitar's tone); buzz detection; and the intro again. On a wide screen the sections are in two
  columns, the second from chord detection on, so that all of them show at once.
-->
<script lang="ts">
  import { STRICTNESS, TONES } from '../common/audio/chroma.ts';
  import { RESPONSE } from '../common/audio/response.ts';
  import { chordLabel, chordOf } from '../common/chords/chords.ts';
  import { audio, cue, ensureAudio } from '../common/audio/audio.svelte.ts';
  import { dialogs } from '../app/dialogs.svelte.ts';
  import { intro } from '../intro/intro.svelte.ts';
  import { CONFIDENT_MATCH, live } from '../trainer/live.svelte.ts';
  import { mic } from '../common/audio/mic.svelte.ts';
  import { settings, updateSettings } from './settings.svelte.ts';
  import { tone } from '../tone/tone.svelte.ts';
  import { screenWake } from '../common/wake.ts';
  import Icon from '../ui/Icon.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import BuzzSection from './microphone/BuzzSection.svelte';
  import ChromaBars from './microphone/ChromaBars.svelte';
  import MicControls from './microphone/MicControls.svelte';
  import MicStatus from './microphone/MicStatus.svelte';
  import TimingSection from './timing/TimingSection.svelte';
  import { calibrator } from './timing/calibrator.svelte.ts';
  import Button from '../ui/Button.svelte';
  import type { StrictnessName } from '../common/audio/chroma.types.ts';
  import type { ResponseName } from '../common/audio/response.types.ts';

  const options = <K extends string>(levels: Record<K, { label: string }>) =>
    Object.keys(levels)
      .filter((value): value is K => value in levels)
      .map((value) => ({ value, label: levels[value].label }));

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

  function setStrictness(strictness: StrictnessName) {
    updateSettings({ strictness });
    live.refresh();
  }

  const setResponse = (response: ResponseName) => updateSettings({ response });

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

  const on = $derived(mic.state === 'on');
  const badge = $derived(on ? (audio.running ? 'Listening' : 'Paused') : mic.state === 'pending' ? 'Asking…' : 'Off');
  /** The chord heard, and how well it matched, said quietly beside it. */
  const hearing = $derived(
    !live.heard
      ? { name: '—' }
      : live.heard.score >= CONFIDENT_MATCH
        ? { name: chordLabel(chordOf(live.heard.id)), match: `${Math.round(live.heard.score * 100)}% match` }
        : { name: 'not sure' },
  );
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog class="modal" id="settingsDialog" aria-labelledby="settingsHeading" bind:this={dialog} onclose={close} {onclick}>
  <div class="modal-head">
    <h2 id="settingsHeading">Settings</h2>
    <Button variant="ghost" icon id="settingsClose" aria-label="Close settings" onclick={close}><Icon name="cross" /></Button>
  </div>
  <div class="modal-body">
    <div class="modal-col">
      <section class="modal-section" aria-labelledby="micHeading">
        <div class="card-head">
          <h3 class="sub-head" id="micHeading">Microphone</h3>
          <span class="badge" class:on={on && audio.running} id="micBadge">{badge}</span>
        </div>

        <MicStatus prefix="mic" class="mic-off">
          <p class="hint">Audio never leaves this device.</p>
        </MicStatus>

        <div id="micOn" hidden={!on}>
          <MicControls prefix="mic" />
        </div>
      </section>
      <section class="modal-section" aria-labelledby="soundHeading">
        <h3 class="sub-head" id="soundHeading">Sound cues</h3>
        <div class="row">
          <span class="row-label" id="volumeLabel">Volume</span>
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
        </div>
      </section>
      <TimingSection />
      <section class="modal-section" aria-labelledby="screenHeading">
        <h3 class="sub-head" id="screenHeading">Screen</h3>
        <div class="row">
          <span class="row-label" id="keepAwakeLabel">Keep awake</span>
          <label class="switch">
            <input
              type="checkbox"
              role="switch"
              id="keepAwake"
              aria-labelledby="keepAwakeLabel"
              aria-describedby="keepAwakeHint"
              checked={awake}
              disabled={!canKeepAwake}
              onchange={(e) => updateSettings({ keepAwake: e.currentTarget.checked })}
            /><span class="track"></span><span>{awake ? 'On' : 'Off'}</span>
          </label>
        </div>
        <p class="hint" id="keepAwakeHint">
          {canKeepAwake ? 'The screen won’t dim or lock while Helio is showing.' : 'This browser can’t keep the screen awake.'}
        </p>
      </section>
    </div>
    <div class="modal-col">
      <section class="modal-section" id="detectSection" aria-labelledby="detectHeading">
        <h3 class="sub-head" id="detectHeading">Chord detection</h3>
        {#if on}
          <div class="detect-view">
            <ChromaBars />
            <p class="hearing">
              Hearing <strong id="hearing">{hearing.name}</strong>{#if hearing.match}{' '}<span class="note">{hearing.match}</span>{/if}
            </p>
          </div>
        {/if}
        <div class="row">
          <span class="row-label" id="strictLabel">Strictness</span>
          <Segmented id="strictSeg" aria-labelledby="strictLabel" options={options(STRICTNESS)} value={settings.strictness} onpick={setStrictness} />
        </div>
        <div class="row">
          <span class="row-label" id="responseLabel">Responsiveness</span>
          <Segmented id="responseSeg" aria-labelledby="responseLabel" options={options(RESPONSE)} value={settings.response} onpick={setResponse} />
        </div>
        <div class="row">
          <span class="row-label" id="toneLabel">Guitar tone</span>
          <Segmented id="toneSeg" aria-labelledby="toneLabel" options={options(TONES)} value={settings.tone} onpick={(t) => tone.set(t)} />
        </div>
      </section>
      <BuzzSection />
      <section class="modal-section">
        <button
          type="button"
          class="link"
          id="replayIntro"
          onclick={() => {
            close();
            intro.show();
          }}>Show the intro again</button
        >
      </section>
    </div>
  </div>
</dialog>
