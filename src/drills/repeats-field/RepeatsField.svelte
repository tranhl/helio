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
    id="drillsRepeats"
    labelledby="drillsRepeatsLabel"
    value={repeats}
    min={MIN_REPEATS}
    max={MAX_REPEATS}
    unit="×"
    disabled={running}
    less={{ id: 'drillsFewer', label: 'Fewer repeats' }}
    more={{ id: 'drillsMore', label: 'More repeats' }}
    onchange={(times) => drills.setRepeats(times)}
  />
</Field>
