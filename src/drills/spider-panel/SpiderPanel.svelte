<!--
  Drills' Spider walk panel, beside the stage (see DrillsView): the walk's pattern, Basic (a
  finger order on one string) or Advanced (the whole pattern, in the editor, PatternPanel);
  whether the hand stays in place or moves up the neck; what changes on the way back up, Reverse
  and Mirror, Reverse alone on Basic, where on one string Mirror plays what Reverse does; the fret
  the index finger starts on. There is no switch between the exercises: pressing anything here,
  the pick it already has too, puts the walk on the stage. Off the stage, its head says what it
  would play and its picks are outlined, so pressing the one it has reads as doing something.
-->
<script lang="ts">
  import { drills } from '../drills.svelte.ts';
  import { maxFret, MIN_DRILL_FRET } from '../drills.ts';
  import { isSimple, ONE_STRING, plainest, SIMPLE_ORDERS } from '../../today/exercises.ts';
  import PatternPanel from './pattern-panel/PatternPanel.svelte';
  import Segmented from '../../ui/segmented/Segmented.svelte';
  import SavedPanel from '../../settings/saved-panel/SavedPanel.svelte';
  import Stepper from '../../ui/stepper/Stepper.svelte';
  import Switch from '../../ui/switch/Switch.svelte';
  import Field from '../../ui/field/Field.svelte';
  import Badge from '../../ui/badge/Badge.svelte';
  import type { FingerOrder, SpiderPattern } from '../../today/today.types.ts';

  const spider = $derived(drills.picks.spider);
  const pattern = $derived(spider.pattern);
  const advanced = $derived(drills.picks.advanced);
  const onStage = $derived(drills.picks.playing === 'spider');
  const running = $derived(drills.runner.running);
  const spaced = (order: FingerOrder) => [...order].join(' ');

  /**
   * Whether mirroring the shape would play what reversing the group does, as on one string. The
   * pattern is then kept with Mirror off (see drills.pickSpider), and Mirror can't be turned on.
   */
  const twin = $derived(!plainest({ ...pattern, mirror: true }).mirror);

  const change = (to: Partial<SpiderPattern>) => drills.pickSpider({ pattern: { ...pattern, ...to } });
</script>

<SavedPanel panel="spider" class="drills-panel {onStage ? 'on-stage' : 'idle'}">
  {#snippet head()}
    <h2 id="drillsSpiderHeading">Spider walk</h2>
    {#if onStage}
      <Badge id="drillsSpiderState">On the stage</Badge>
    {:else}
      <span class="hint" id="drillsSpiderState">{spaced(pattern.order)}{pattern.upTheNeck ? ' up the neck' : ''} from fret {spider.fret}</span>
    {/if}
  {/snippet}
  <Field label="Pattern" labelId="drillsModeLabel">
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
  </Field>
  <!-- Under Advanced, the order is picked in the editor's list instead. On Basic, one picked plays on one string, Reverse as it was. -->
  {#if advanced}
    <PatternPanel />
  {:else}
    <Field label="Finger order" labelId="drillsPatternLabel">
      {#snippet note()}{#if !isSimple(pattern)}<span class="note drills-pattern-note" id="drillsPatternNote">custom pattern</span>{/if}{/snippet}
      <Segmented
        id="drillsPattern"
        aria-labelledby="drillsPatternLabel"
        options={SIMPLE_ORDERS.map((value) => ({ value, label: spaced(value) }))}
        value={isSimple(pattern) ? pattern.order : null}
        disabled={running}
        onpick={(order) => order && change({ order, strings: ONE_STRING, mirror: false })}
      />
    </Field>
  {/if}
  <Field label="Walk" labelId="drillsWalkLabel">
    <Segmented
      id="drillsWalk"
      class="grid"
      aria-labelledby="drillsWalkLabel"
      options={[
        { value: false, label: 'In place' },
        { value: true, label: 'Up the neck', title: 'The hand moves a fret up the neck each time it crosses the strings, till the pinky is on the 12th fret' },
      ]}
      value={pattern.upTheNeck}
      disabled={running}
      onpick={(upTheNeck) => change({ upTheNeck })}
    />
  </Field>
  <!-- On Basic, on one string, Mirror would play what Reverse does: Reverse alone. -->
  <Field label="On the way back up" labelId="drillsBackLabel">
    <div class="pattern-back" id="drillsBack" role="group" aria-labelledby="drillsBackLabel">
      <Switch
        id="drillsReverse"
        title="Each group of four is played backwards"
        text="Reverse"
        icon="reverse"
        checked={pattern.reverse}
        disabled={running}
        onchange={(reverse) => change({ reverse })}
      />
      {#if advanced}
        <Switch
          id="drillsMirror"
          class={{ off: twin }}
          title={twin ? 'Here mirroring plays what Reverse does' : 'The shape is mirrored: the fingers run backwards, each note on its string'}
          text="Mirror"
          icon="mirror"
          checked={pattern.mirror}
          disabled={running || twin}
          onchange={(mirror) => change({ mirror })}
        />
      {/if}
    </div>
  </Field>
  <Field label="Index finger on" labelId="drillsFretLabel">
    <Stepper
      less={{ id: 'drillsFretDown', label: 'Lower fret', disabled: running || spider.fret <= MIN_DRILL_FRET, onclick: () => drills.pickSpider({ fret: spider.fret - 1 }) }}
      more={{ id: 'drillsFretUp', label: 'Higher fret', disabled: running || spider.fret >= maxFret(pattern), onclick: () => drills.pickSpider({ fret: spider.fret + 1 }) }}
    >
      <output class="time-value" id="drillsFret" aria-labelledby="drillsFretLabel">Fret {spider.fret}</output>
    </Stepper>
  </Field>
</SavedPanel>
