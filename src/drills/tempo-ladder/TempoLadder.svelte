<!--
  The tempo ladder, under the stage: on or off, the rung you're on between the one below and the
  one above, and the ladders climbed, both exercises', any of which puts its exercise on the stage
  (see drills.svelte.ts).
-->
<script lang="ts">
  import { BPM_STEP, CLEAN_TO_CLIMB, ladderKey, MAX_BPM, MESSY_TO_DROP, MIN_BPM } from '../../today/plan.ts';
  import { ladderRows, SCALE_PATTERN_WORDS, waysBack } from '../drills.ts';
  import { drills } from '../drills.svelte.ts';
  import { ladder } from '../../today/ladder.svelte.ts';
  import { today } from '../../today/today.svelte.ts';
  import { onOneString, shapeName } from '../../today/exercises.ts';
  import Icon from '../../ui/icon/Icon.svelte';
  import Legend from '../../ui/legend/Legend.svelte';
  import ShapeMark from '../shape-mark/ShapeMark.svelte';
  import Switch from '../../ui/switch/Switch.svelte';
  import Badge from '../../ui/badge/Badge.svelte';
  import Card from '../../ui/card/Card.svelte';
  import type { FingerOrder } from '../../today/today.types.ts';

  const exercise = $derived(drills.exercise);
  const running = $derived(drills.runner.running);
  const rung = $derived(drills.rung);
  const bpm = $derived(drills.bpm);
  const climbing = $derived(drills.picks.ladder);
  const spaced = (order: FingerOrder) => [...order].join(' ');
  const rows = $derived(ladderRows(ladder.rungs, exercise, today.learned.boxes));
</script>

<Card class="drills-ladder" aria-labelledby="drillsLadderHeading">
  {#snippet head()}
    <h2 id="drillsLadderHeading">Tempo ladder</h2>
    <Legend id="drillsLadderInfo" info="About the tempo ladder">
      Two clean runs in a row raise the tempo by {BPM_STEP} bpm. Two in a row that aren't clean lower it by {BPM_STEP}. Each spider walk keeps a tempo of its own for its pattern, fret and note
      value, and each scale for its box, pattern, key and note value.
    </Legend>
    <Switch id="drillsLadderOn" labelledby="drillsLadderHeading" checked={climbing} disabled={running} onchange={(on) => drills.useLadder(on)} />
  {/snippet}
  <!--
    The ladder drawn, in place of words (those are in the i's popover): the rung you're on, the one above with a square to fill for each clean run it takes, and
    the one below with a crossed square to fill for each run that isn't clean. Lying on their side in a wide card, the one below at the left; stacked on a phone.
  -->
  <ol class="rungs" class:off={!climbing} id="drillsRungs" aria-hidden="true">
    {#if rung.bpm < MAX_BPM}
      <li class="rung above" title="Two clean runs in a row: up {BPM_STEP} bpm">
        <Icon name="arrow-up" /><span>{rung.bpm + BPM_STEP} bpm</span>
        <span class="pips">{#each { length: CLEAN_TO_CLIMB }, i}<span class="pip" class:on={climbing && i < rung.clean}></span>{/each}</span>
      </li>
    {/if}
    <li class="rung now"><span class="rung-mark"></span><span>{rung.bpm} bpm</span></li>
    {#if rung.bpm > MIN_BPM}
      <li class="rung below" title="Two runs in a row that aren't clean: down {BPM_STEP} bpm">
        <Icon name="arrow-down" /><span>{rung.bpm - BPM_STEP} bpm</span>
        <span class="pips">{#each { length: MESSY_TO_DROP }, i}<span class="pip miss" class:on={climbing && i < rung.messy}><Icon name="cross" /></span>{/each}</span>
      </li>
    {/if}
  </ol>
  <p class="ladder-climb sr-only">
    {#if climbing}
      <span id="drillsClean">{rung.clean} of {CLEAN_TO_CLIMB} clean runs, {bpm < MAX_BPM ? `then ${Math.min(bpm + BPM_STEP, MAX_BPM)} bpm` : `and ${MAX_BPM} bpm is the top`}</span>.
      <span id="drillsMessy">{rung.messy} of {MESSY_TO_DROP} runs that weren't clean, {bpm > MIN_BPM ? `then ${Math.max(bpm - BPM_STEP, MIN_BPM)} bpm` : `and ${MIN_BPM} bpm is the bottom`}</span>.
    {:else}
      Runs are played at the tempo set, and leave the ladder as it is.
    {/if}
  </p>
  <!-- A tile for each ladder, a fact at each corner: what it plays over where (a walk's fret, a scale's key) at the left, its tempo over its note value at the right. -->
  <div class="ladder-list">
    <span class="field-label" id="drillsLaddersLabel">Your ladders</span>
    <ul id="drillsLadders" aria-labelledby="drillsLaddersLabel">
      {#each rows as { exercise: row, rung: at, current, today: todays } (ladderKey(row))}
        <li>
          <button type="button" class="ladder-row" aria-pressed={current} disabled={running} onclick={() => drills.pickExercise(row)}>
            {#if row.kind === 'spider'}
              <span class="ladder-order"
                >{spaced(row.pattern.order)}{#if !onOneString(row.pattern.strings)}{' '}<ShapeMark strings={row.pattern.strings} /><span class="sr-only">{shapeName(row.pattern.strings) ?? 'custom shape'}</span>{/if}{#each waysBack(row.pattern) as { icon, name, title } (icon)}{' '}<span
                    class="way-mark"
                    {title}><Icon name={icon} /><span class="sr-only">{name}</span></span
                  >{/each}{#if todays}{' '}<Badge>Today</Badge>{/if}</span
              >
              <!-- Up the neck, said before the fret, breaking between the two where there's no room for both. -->
              <span class="ladder-fret"
                >{#if row.pattern.upTheNeck}<span>up the neck</span>{' '}{/if}<span>{row.pattern.upTheNeck ? 'from ' : ''}fret {row.fret}</span></span
              >
            {:else}
              <span class="ladder-order">Box {row.box} {SCALE_PATTERN_WORDS[row.pattern]}{#if todays}{' '}<Badge>Today</Badge>{/if}</span>
              <span class="ladder-fret">{row.key.name} major</span>
            {/if}
            <span class="ladder-notes">{row.notes}</span>
            <span class="ladder-bpm">{at.bpm} bpm</span>
          </button>
        </li>
      {/each}
    </ul>
  </div>
</Card>
