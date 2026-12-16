<!--
  Repeats, in the run's settings beside the note value and the tempo: how many times through a
  run plays the exercise on the stage, with no stop, 1× to 8× (see repeats.ts). A stepper under
  its label, as Tempo is. Each exercise keeps its own; it can't change during a run.
-->
<script lang="ts">
  import { drills } from '../drills.svelte.ts';
  import { MAX_REPEATS, MIN_REPEATS } from '../repeats.ts';
  import Field from '../../ui/field/Field.svelte';
  import Stepper from '../../ui/stepper/Stepper.svelte';

  const repeats = $derived(drills.repeats);
  const running = $derived(drills.runner.running);
</script>

<Field label="Repeats" labelId="drillsRepeatsLabel">
  <Stepper
    less={{ id: 'drillsFewer', label: 'Fewer repeats', disabled: running || repeats <= MIN_REPEATS, onclick: () => drills.setRepeats(repeats - 1) }}
    more={{ id: 'drillsMore', label: 'More repeats', disabled: running || repeats >= MAX_REPEATS, onclick: () => drills.setRepeats(repeats + 1) }}
  >
    <output class="time-value" id="drillsRepeats" aria-labelledby="drillsRepeatsLabel">{repeats}×</output>
  </Stepper>
</Field>
