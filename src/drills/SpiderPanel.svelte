<!--
  Drills' Spider walk panel, beside the stage (see DrillsView): the walk's pattern, Basic (a
  finger order) or Advanced (the whole pattern, in the editor, PatternPanel); the fret the index
  finger starts on; and Preview, which steps the stage's neck through the walk's notes. There is
  no switch between the exercises: pressing anything here, the pick it already has too, puts the
  walk on the stage. Off the stage, its head says what it would play and its picks are outlined,
  so pressing the one it has reads as doing something.
-->
<script lang="ts">
  import { drills } from './drills.svelte.ts';
  import { MAX_DRILL_FRET, MIN_DRILL_FRET } from './drills.ts';
  import { isSimple, simplePattern, SIMPLE_ORDERS } from '../today/exercises.ts';
  import Icon from '../common/Icon.svelte';
  import PatternPanel from './PatternPanel.svelte';
  import Segmented from '../common/Segmented.svelte';
  import SidePanel from '../trainer/setup/SidePanel.svelte';
  import type { FingerOrder } from '../today/today.types.ts';

  const spider = $derived(drills.picks.spider);
  const pattern = $derived(spider.pattern);
  const advanced = $derived(drills.picks.advanced);
  const onStage = $derived(drills.picks.playing === 'spider');
  const running = $derived(drills.runner.running);
  const previewing = $derived(onStage && drills.preview !== null);
  const spaced = (order: FingerOrder) => [...order].join(' ');
</script>

<SidePanel panel="spider" class="drills-panel {onStage ? 'on-stage' : 'idle'}">
  {#snippet head()}
    <h2 id="drillsSpiderHeading">Spider walk</h2>
    <span class={onStage ? 'badge' : 'hint'} id="drillsSpiderState">{onStage ? 'On the stage' : `${spaced(pattern.order)} from fret ${spider.fret}`}</span>
  {/snippet}
  <div class="control">
    <span class="field-label" id="drillsModeLabel">Pattern</span>
    <Segmented
      id="drillsMode"
      aria-labelledby="drillsModeLabel"
      options={[
        { value: false, label: 'Basic' },
        { value: true, label: 'Advanced' },
      ]}
      value={advanced}
      onpick={(open) => drills.showEditor(open)}
    />
  </div>
  <!-- Under Advanced, the order is picked in the editor's list instead. -->
  {#if advanced}
    <PatternPanel />
  {:else}
    <div class="control">
      <span class="field-label ends" id="drillsPatternLabel"
        ><span>Finger order</span
        >{#if !isSimple(pattern)}{' '}<span class="note drills-pattern-note" id="drillsPatternNote">custom pattern</span>{/if}</span
      >
      <Segmented
        id="drillsPattern"
        aria-labelledby="drillsPatternLabel"
        options={SIMPLE_ORDERS.map((value) => ({ value, label: spaced(value) }))}
        value={isSimple(pattern) ? pattern.order : null}
        disabled={running}
        onpick={(order) => order && drills.pickSpider({ pattern: simplePattern(order) })}
      />
    </div>
  {/if}
  <div class="ends drills-row">
    <span class="field-label" id="drillsFretLabel">Index finger on</span>
    <div class="stepper">
      <button
        type="button"
        class="btn icon"
        id="drillsFretDown"
        aria-label="Lower fret"
        disabled={running || spider.fret <= MIN_DRILL_FRET}
        onclick={() => drills.pickSpider({ fret: spider.fret - 1 })}>−</button
      >
      <output class="time-value" id="drillsFret" aria-labelledby="drillsFretLabel">Fret {spider.fret}</output>
      <button
        type="button"
        class="btn icon"
        id="drillsFretUp"
        aria-label="Higher fret"
        disabled={running || spider.fret >= MAX_DRILL_FRET}
        onclick={() => drills.pickSpider({ fret: spider.fret + 1 })}>+</button
      >
    </div>
  </div>
  <button type="button" class="btn ghost drills-preview" id="drillsPreview" aria-pressed={previewing} disabled={running} onclick={() => drills.togglePreview('spider')}>
    <Icon name={previewing ? 'stop' : 'play'} />{previewing ? 'Stop' : 'Preview'}
  </button>
</SidePanel>
