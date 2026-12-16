<!--
  The microphone's controls once it's on: which input, its level against the noise gate, the gate,
  and Calibrate. Shown in Settings and in the intro alike; `prefix` names their elements
  (micGate, introGate, ...).
-->
<script lang="ts">
  import { meterPercent, mic } from '../../../common/audio/mic.svelte.ts';
  import { settings } from '../../settings.svelte.ts';
  import DevicePicker from '../device-picker/DevicePicker.svelte';
  import StrumDot from './strum-dot/StrumDot.svelte';
  import Button from '../../../ui/button/Button.svelte';
  import Row from '../../../ui/row/Row.svelte';

  let { prefix }: { prefix: string } = $props();
</script>

<div class="mic-controls">
  <Row label="Input" labelId="{prefix}DeviceLabel">
    <DevicePicker id="{prefix}Device" labelledby="{prefix}DeviceLabel" />
  </Row>

  <div class="meter-wrap">
    <div class="meter" title="Input level (guitar range)">
      <div class="meter-fill" class:open={mic.level?.voiced} id="{prefix}Meter" style:width={mic.level ? `${mic.level.percent}%` : undefined}></div>
      <div class="meter-gate" id="{prefix}GateLine" style:left="{meterPercent(settings.gateDb)}%"></div>
    </div>
    <StrumDot />
  </div>

  <Row label="Noise gate" labelId="{prefix}GateLabel">
    <input type="range" id="{prefix}Gate" aria-labelledby="{prefix}GateLabel" min="-80" max="-20" step="1" value={settings.gateDb} oninput={(e) => mic.setGate(Number(e.currentTarget.value))} />
    <output id="{prefix}GateValue" for="{prefix}Gate">{settings.gateDb} dB</output>
  </Row>
  <Button small id="{prefix}Calibrate" disabled={mic.calibrating} onclick={() => mic.calibrate()}
    >{mic.calibrating ? 'Stay quiet…' : 'Calibrate'}</Button
  >
</div>
