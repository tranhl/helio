<!--
  The pattern editor, under Advanced in Drills' Spider walk panel (see SpiderPanel): the shapes
  to start from; a small neck, a column for each finger and a row for each string of a group of
  four (its lowest at the bottom, as on the stage's neck), each finger's dot numbered by when
  it's played; the order, from a list or entered on the dots; and what changes on the way back
  up, Reverse and Mirror. Where the two would play the same (on one string, say), Mirror is off.
  Each change puts the walk on the stage, which shows it at once.
-->
<script lang="ts">
  import { drills } from './drills.svelte.ts';
  import Icon from '../common/Icon.svelte';
  import { FINGERS, fingersOf, plainest, SHAPES, withFingerOn } from '../today/exercises.ts';
  import { FINGERS as FINGER_NAMES } from '../learn/scale/scale.ts';
  import OrderMenu from './OrderMenu.svelte';
  import Segmented from '../common/Segmented.svelte';
  import type { Finger, FingerOrder, SpiderPattern, StringUp } from '../today/today.types.ts';

  const ROWS: StringUp[] = [3, 2, 1, 0];
  const ROW_NAMES = ['Lowest string', 'Next string', 'Two up', 'Three up'];
  const NTH = ['first', 'second', 'third', 'fourth'];

  const pattern = $derived(drills.picks.spider.pattern);
  const fret = $derived(drills.picks.spider.fret);
  const disabled = $derived(drills.runner.running);
  const shape = $derived(SHAPES.findIndex(({ strings }) => strings.join('') === pattern.strings.join('')));
  /** The fingers tapped so far while an order is entered on the dots (after Custom…), or null. */
  let entry = $state<Finger[] | null>(null);

  /**
   * Whether mirroring the shape would play what reversing the group does, as on one string. The
   * pattern is then kept with Mirror off (see drills.pickSpider), and Mirror can't be turned on.
   */
  const twin = $derived(!plainest({ ...pattern, mirror: true }).mirror);

  const change = (to: Partial<SpiderPattern>) => drills.pickSpider({ pattern: { ...pattern, ...to } });

  /** When a finger is played, 1 to 4; while an order is entered, its place in it so far, if it has one. */
  const when = (finger: Finger) => (entry ? entry.indexOf(finger) + 1 || null : fingersOf(pattern.order).indexOf(finger) + 1);

  /** A tap on an empty square moves its finger there; while an order is entered, one on a dot plays that finger next. */
  function tap(finger: Finger, string: StringUp) {
    if (!entry) return change({ strings: withFingerOn(pattern.strings, finger, string) });
    const fingers = [...entry, finger];
    if (fingers.length < 3) entry = fingers;
    else {
      entry = null;
      drills.keepOrder([...fingers, ...FINGERS.filter((f) => !fingers.includes(f))].join('') as FingerOrder);
    }
  }

  const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
</script>

<!-- Escape stops an order being entered, wherever the focus is: a click on a square leaves none there (see App.svelte). -->
<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && entry && !e.defaultPrevented) entry = null;
  }}
/>

<div class="pattern-panel" class:running={disabled} id="drillsPatternPanel">
  <div class="control">
    <span class="field-label" id="drillsShapeLabel">Shape</span>
    <Segmented
      id="drillsShape"
      class="grid"
      aria-labelledby="drillsShapeLabel"
      options={SHAPES.map(({ name }, i) => ({ value: i, label: name }))}
      value={shape}
      {disabled}
      onpick={(i) => change({ strings: SHAPES[i].strings })}
    />
  </div>

  <div class="control">
    <div class="shape-neck" id="drillsShapeNeck" class:entering={entry} role="group" aria-label="Each finger's string, in a group of four">
      <span></span>
      {#each FINGERS as finger (finger)}
        <span class="shape-fret" aria-hidden="true">{fret + finger - 1}</span>
      {/each}
      {#each ROWS as string (string)}
        <span class="shape-string" aria-hidden="true">{ROW_NAMES[string]}</span>
        {#each FINGERS as finger (finger)}
          {@const on = pattern.strings[finger - 1] === string}
          {@const n = when(finger)}
          <button
            type="button"
            class="shape-cell"
            disabled={disabled || (entry ? !on || n !== null : on)}
            aria-label="{capital(FINGER_NAMES[finger - 1])} finger, fret {fret + finger - 1}, {ROW_NAMES[string].toLowerCase()}{on
              ? n
                ? `, played ${NTH[n - 1]}`
                : ''
              : ', empty'}"
            onclick={() => tap(finger, string)}
          >
            {#if on}<span class="walk-dot" class:pending={n === null}>{n ?? ''}</span>{/if}
          </button>
        {/each}
      {/each}
      <span></span>
      {#each FINGERS as finger (finger)}
        <span class="shape-finger" aria-hidden="true">{capital(FINGER_NAMES[finger - 1])}</span>
      {/each}
    </div>
    {#if entry}<p class="hint" id="drillsShapeHint" aria-live="polite">Step {entry.length + 1} of 3: tap the finger you play {NTH[entry.length]}.</p>{/if}
  </div>

  <div class="ends drills-row">
    <span class="field-label" id="drillsOrderLabel">Order</span>
    <OrderMenu
      id="drillsOrder"
      labelledby="drillsOrderLabel"
      value={entry ? null : pattern.order}
      saved={drills.picks.orders}
      {disabled}
      onpick={(order) => {
        entry = null;
        change({ order });
      }}
      oncustom={() => {
        drills.pickSpider();
        entry = [];
      }}
      onremove={(order) => drills.forgetOrder(order)}
    />
  </div>

  <div class="control">
    <span class="field-label" id="drillsBackLabel">On the way back up</span>
    <div class="pattern-back" role="group" aria-labelledby="drillsBackLabel">
      <label class="switch" title="Each group of four is played backwards">
        <input type="checkbox" role="switch" id="drillsReverse" checked={pattern.reverse} {disabled} onchange={(e) => change({ reverse: e.currentTarget.checked })} /><span
          class="track"
        ></span><span>Reverse</span><Icon name="reverse" />
      </label>
      <label class="switch" class:off={twin} title={twin ? 'Here mirroring plays what Reverse does' : 'The shape is mirrored: the fingers run backwards, each note on its string'}>
        <input
          type="checkbox"
          role="switch"
          id="drillsMirror"
          checked={pattern.mirror}
          disabled={disabled || twin}
          onchange={(e) => change({ mirror: e.currentTarget.checked })}
        /><span class="track"></span><span>Mirror</span><Icon name="mirror" />
      </label>
    </div>
  </div>
</div>
