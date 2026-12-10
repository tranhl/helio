<!-- What a Rhythm run plays: the progression, the strumming pattern, the tempo and how many times through. -->
<script lang="ts">
  import { BPM_MIN, BPM_STEP, CUSTOM, PATTERNS, PROGRESSIONS } from './rhythm.ts';
  import { REPEAT_OPTIONS, clampBpm } from '../settings/settings.ts';
  import { rhythm } from './rhythm.svelte.ts';
  import { settings } from '../settings/settings.svelte.ts';
  import Dropdown from '../common/Dropdown.svelte';
  import Segmented from '../common/Segmented.svelte';

  // A dropdown's rows: the presets, then Custom.
  const options = (presets: { id: string; label: string }[]) => [...presets, { id: CUSTOM, label: 'Custom' }].map(({ id, label }) => ({ value: id, label }));
  const REPEATS = REPEAT_OPTIONS.map((n) => ({ value: n, label: `${n}×` }));
</script>

<section class="controls card" aria-label="Rhythm settings">
  <div class="control">
    <span class="field-label" id="rhythmProgressionLabel">Progression</span>
    <Dropdown
      id="rhythmProgression"
      labelledby="rhythmProgressionLabel"
      value={settings.progression}
      options={options(PROGRESSIONS)}
      disabled={rhythm.running}
      onpick={(id) => rhythm.set('progression', id)}
    />
  </div>
  <div class="control">
    <span class="field-label" id="rhythmPatternLabel">Strumming</span>
    <Dropdown
      id="rhythmPattern"
      labelledby="rhythmPatternLabel"
      value={settings.pattern}
      options={options(PATTERNS)}
      disabled={rhythm.running}
      onpick={(id) => rhythm.set('pattern', id)}
    />
  </div>
  <div class="control">
    <span class="field-label" id="bpmLabel">Tempo</span>
    <div class="stepper">
      <button
        type="button"
        class="btn icon"
        id="bpmDown"
        aria-label="Slower"
        disabled={rhythm.running || settings.bpm <= BPM_MIN}
        onclick={() => rhythm.set('bpm', clampBpm(settings.bpm - BPM_STEP, rhythm.maxBpm))}>−</button
      >
      <output class="time-value" id="bpmValue" aria-labelledby="bpmLabel">{settings.bpm} bpm</output>
      <button
        type="button"
        class="btn icon"
        id="bpmUp"
        aria-label="Faster"
        title={settings.bpm >= rhythm.maxBpm ? `${rhythm.maxBpm} bpm is as fast as this pattern can be heard` : undefined}
        disabled={rhythm.running || settings.bpm >= rhythm.maxBpm}
        onclick={() => rhythm.set('bpm', clampBpm(settings.bpm + BPM_STEP, rhythm.maxBpm))}>+</button
      >
    </div>
  </div>
  <div class="control">
    <span class="field-label" id="repeatsLabel">Times through</span>
    <Segmented
      id="repeatsSeg"
      aria-labelledby="repeatsLabel"
      options={REPEATS}
      value={settings.repeats}
      disabled={rhythm.running}
      onpick={(n) => rhythm.set('repeats', n)}
    />
  </div>
</section>
