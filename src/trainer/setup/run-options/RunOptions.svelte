<!-- The run options under the stage: Challenge or Practice, time per chord, shuffled or in order, chords per run, and what the stage shows. -->
<script lang="ts">
  import { RUN_OPTIONS, TIME_STEP } from "../../../settings/settings.ts";
  import { formatSeconds } from "../../../common/format.ts";
  import {
    setMode,
    setOrder,
    setRunLength,
    setShowChart,
    setShowNext,
    setTimeLimit,
  } from "../run-setup.ts";
  import { settings } from "../../../settings/settings.svelte.ts";
  import Segmented from "../../../ui/segmented/Segmented.svelte";
  import Stepper from '../../../ui/stepper/Stepper.svelte';
  import Field from '../../../ui/field/Field.svelte';
  import Card from '../../../ui/card/Card.svelte';
  import Toggle from '../../../ui/toggle/Toggle.svelte';
  import type { Mode, Order } from "../../../settings/settings.types.ts";

  const MODES: { value: Mode; label: string }[] = [
    { value: "challenge", label: "Challenge" },
    { value: "practice", label: "Practice" },
  ];
  // Practice always brings up the slowest chords most: only challenges have an order.
  const ORDERS: { value: Order; label: string }[] = [
    { value: "random", label: "Shuffle" },
    { value: "sequential", label: "In order" },
  ];
  const LENGTHS = RUN_OPTIONS.map((n) => ({
    value: n,
    label: n ? String(n) : "Endless",
    icon: n ? undefined : ("infinity" as const),
  }));
</script>

<Card class="controls run-options" aria-label="Run settings">
  <Field label="Mode" labelId="modeLabel" id="modeControl">
    <Segmented
      class="mode-seg"
      id="modeSeg"
      aria-labelledby="modeLabel"
      options={MODES}
      value={settings.mode}
      onpick={setMode}
    />
  </Field>
  <Field label="Time per chord" labelId="timeLabel" id="timeField" hidden={settings.mode === "practice"}>
    <Stepper
      less={{ id: 'timeDown', label: 'Less time', onclick: () => setTimeLimit(settings.timeLimit - TIME_STEP) }}
      more={{ id: 'timeUp', label: 'More time', onclick: () => setTimeLimit(settings.timeLimit + TIME_STEP) }}
    >
      <output class="time-value" id="timeValue" aria-labelledby="timeLabel">
        {formatSeconds(settings.timeLimit)}
      </output>
    </Stepper>
  </Field>
  <Field label="Order" labelId="orderLabel" id="orderField" hidden={settings.mode === "practice"}>
    <Segmented
      id="orderSeg"
      aria-labelledby="orderLabel"
      options={ORDERS}
      value={settings.order}
      onpick={setOrder}
    />
  </Field>
  <Field label="Chords per run" labelId="runLabel">
    <Segmented
      id="runSeg"
      aria-labelledby="runLabel"
      options={LENGTHS}
      value={settings.runLength}
      onpick={setRunLength}
    />
  </Field>
  <Field label="Show" labelId="showLabel">
    <div class="toggles" role="group" aria-labelledby="showLabel">
      <Toggle id="showChart" text="Chart" title="Chord chart (H)" checked={settings.showChart} onchange={setShowChart} />
      <Toggle id="showNext" text="Next" title="The next chord, waiting to the right" checked={settings.showNext} onchange={setShowNext} />
    </div>
  </Field>
</Card>
