<!--
  Settings' Timing section: the timing offset, as a line on a bar and in milliseconds. It is how
  much later a note reaches Helio than the browser says (see common/audio/latency.ts). The
  player sets it by hand, or by playing: Calibrate plays the click, and the line follows where
  their picks land (see calibrator.svelte.ts). Until they set one it is what a run last measured
  from the click, and Reset goes back to that.
-->
<script lang="ts">
  import { offsetInUse } from '../../common/audio/latency.ts';
  import { OFFSET_MAX, OFFSET_MIN } from '../settings.ts';
  import { settings, updateSettings } from '../settings.svelte.ts';
  import { barPosition, clampOffset } from './calibration.ts';
  import { calibrator } from './calibrator.svelte.ts';
  import Button from '../../ui/button/Button.svelte';
  import Stepper from '../../ui/stepper/Stepper.svelte';
  import Row from '../../ui/row/Row.svelte';
  import LinkButton from '../../ui/link-button/LinkButton.svelte';

  const MIN = OFFSET_MIN * 1000;
  const MAX = OFFSET_MAX * 1000;

  const offset = $derived(offsetInUse({ set: settings.timingOffset, measured: settings.timingMeasured }));
  const ms = $derived(Math.round(offset * 1000));
  const own = $derived(settings.timingOffset !== null);

  const set = (value: number) => updateSettings({ timingOffset: clampOffset(value / 1000) });

  const said = $derived(
    calibrator.running
      ? `Pick one note on every click. ${calibrator.picks} heard.`
      : calibrator.status || (own ? 'Set by you.' : settings.timingMeasured !== null ? 'Measured from the click.' : 'Not measured yet.'),
  );
</script>

<section class="modal-section" id="timingSection" aria-labelledby="timingHeading" data-downbeat={calibrator.downbeat ?? undefined}>
  <h3 class="sub-head" id="timingHeading">Timing</h3>
  <div class="timing" aria-hidden="true">
    <div class="timing-bar" id="timingBar">
      <span class="timing-zero" style:--at={barPosition(0)}></span>
      <span class="timing-line" id="timingLine" style:--at={barPosition(offset)}></span>
    </div>
    <div class="timing-scale">
      <span>{MIN}</span>
      <span class="timing-scale-zero" style:--at={barPosition(0)}>0</span>
      <span>{MAX} ms</span>
    </div>
  </div>
  <Row label="Offset" labelId="timingLabel">
    <Stepper
      class="timing-stepper"
      id="timingValue"
      labelledby="timingLabel"
      value={ms}
      min={MIN}
      max={MAX}
      unit="ms"
      disabled={calibrator.running}
      less={{ id: 'timingDown', label: '1 ms less' }}
      more={{ id: 'timingUp', label: '1 ms more' }}
      onchange={set}
    />
    <Button
      small
      id="timingCalibrate"
      aria-label={calibrator.running ? 'Stop calibrating' : 'Calibrate timing'}
      onclick={() => (calibrator.running ? calibrator.stop() : calibrator.start())}>{calibrator.running ? 'Stop' : 'Calibrate'}</Button
    >
  </Row>
  <p class="hint timing-said">
    <span id="timingSaid" role="status">{said}</span>
    {#if own && !calibrator.running}
      <LinkButton id="timingReset" onclick={() => updateSettings({ timingOffset: null })}>Reset</LinkButton>
    {/if}
  </p>
</section>
