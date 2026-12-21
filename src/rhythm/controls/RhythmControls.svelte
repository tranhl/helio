<!-- What a Rhythm run plays: the progression, the strumming pattern, the tempo and how many times through. -->
<script lang="ts">
  import { BPM_MIN, BPM_STEP, CUSTOM, PATTERNS, PROGRESSIONS } from '../rhythm.ts';
  import { REPEAT_OPTIONS, clampBpm } from '../../settings/settings.ts';
  import { rhythm } from '../rhythm.svelte.ts';
  import { settings } from '../../settings/settings.svelte.ts';
  import Dropdown from '../../ui/dropdown/Dropdown.svelte';
  import Segmented from '../../ui/segmented/Segmented.svelte';
  import Stepper from '../../ui/stepper/Stepper.svelte';
  import Field from '../../ui/field/Field.svelte';
  import Card from '../../ui/card/Card.svelte';

  // A dropdown's rows: the presets, then Custom.
  const options = (presets: { id: string; label: string }[]) => [...presets, { id: CUSTOM, label: 'Custom' }].map(({ id, label }) => ({ value: id, label }));
  const REPEATS = REPEAT_OPTIONS.map((n) => ({ value: n, label: `${n}×` }));
</script>

<Card class="controls" aria-label="Rhythm settings">
  <Field label="Progression" labelId="rhythmProgressionLabel">
    <Dropdown
      id="rhythmProgression"
      labelledby="rhythmProgressionLabel"
      value={settings.progression}
      options={options(PROGRESSIONS)}
      disabled={rhythm.running}
      onpick={(id) => rhythm.set('progression', id)}
    />
  </Field>
  <Field label="Strumming" labelId="rhythmPatternLabel">
    <Dropdown
      id="rhythmPattern"
      labelledby="rhythmPatternLabel"
      value={settings.pattern}
      options={options(PATTERNS)}
      disabled={rhythm.running}
      onpick={(id) => rhythm.set('pattern', id)}
    />
  </Field>
  <Field label="Tempo" labelId="bpmLabel">
    <Stepper
      id="bpmValue"
      labelledby="bpmLabel"
      value={settings.bpm}
      min={BPM_MIN}
      max={rhythm.maxBpm}
      step={BPM_STEP}
      unit="bpm"
      disabled={rhythm.running}
      less={{ id: 'bpmDown', label: 'Slower' }}
      more={{ id: 'bpmUp', label: 'Faster', title: settings.bpm >= rhythm.maxBpm ? `${rhythm.maxBpm} bpm is as fast as this pattern can be heard` : undefined }}
      onchange={(bpm) => rhythm.set('bpm', clampBpm(bpm, rhythm.maxBpm))}
    />
  </Field>
  <Field label="Times through" labelId="repeatsLabel">
    <Segmented
      id="repeatsSeg"
      aria-labelledby="repeatsLabel"
      options={REPEATS}
      value={settings.repeats}
      disabled={rhythm.running}
      onpick={(n) => rhythm.set('repeats', n)}
    />
  </Field>
</Card>
