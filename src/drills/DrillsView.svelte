<!--
  The Drills view, laid out as the Chords view is: the spider walk on the stage with Start, and
  the legend for the neck at its top right; under it the pattern, in a card of its own (Basic or
  Advanced: a finger order, or the whole pattern in the editor; and Preview, which steps the
  stage's neck through the pattern's notes), then what it's played in (the
  fret, the note value and the tempo), and how the run is going; beside them, the tempo ladder:
  on or off, drawn as the rung you're on between the one above and the one below, and the ladders
  climbed (see drills.svelte.ts).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { BPM_STEP, CLEAN_TO_CLIMB, goodNotes, ladderKey, MAX_BPM, MIN_BPM, NOTE_VALUES } from '../today/plan.ts';
  import { ladderRows, MAX_DRILL_FRET, MIN_DRILL_FRET } from './drills.ts';
  import { drills } from './drills.svelte.ts';
  import { ladder } from '../today/ladder.svelte.ts';
  import { navigation } from '../app/navigation.svelte.ts';
  import { FINGERS, isSimple, onOneString, shapeName, simplePattern, SIMPLE_ORDERS, spiderFingers } from '../today/exercises.ts';
  import Dropdown from '../common/Dropdown.svelte';
  import Icon from '../common/Icon.svelte';
  import Legend from '../common/Legend.svelte';
  import PatternPanel from './PatternPanel.svelte';
  import RunKey from '../today/RunKey.svelte';
  import RunSay from '../today/RunSay.svelte';
  import Segmented from '../common/Segmented.svelte';
  import StartIcon from '../common/StartIcon.svelte';
  import WalkNeck from '../today/WalkNeck.svelte';
  import { showWhole } from '../common/in-view.ts';
  import type { FingerOrder, SpiderPattern, SpiderShape } from '../today/today.types.ts';

  const runner = drills.runner;
  const run = $derived(drills.run);
  const rung = $derived(drills.rung);
  const fingers = $derived(spiderFingers(drills.picks.fret, run.notes));
  const running = $derived(runner.running);
  const bpm = $derived(drills.bpm);
  const climbing = $derived(drills.picks.ladder);
  const pattern = $derived(drills.picks.pattern);
  const advanced = $derived(drills.picks.advanced);
  const previewing = $derived(drills.preview !== null);
  const spaced = (order: FingerOrder) => [...order].join(' ');
  const rows = $derived(ladderRows(ladder.rungs, drills.exercise));

  /** What changes on a walk's way back, as the stage's line and a ladder's row mark it: each with the icon its switch has in the pattern editor. */
  const waysBack = ({ reverse, mirror }: SpiderPattern) => [
    ...(reverse ? [{ icon: 'reverse', name: 'Reversed', title: 'Reversed on the way back up' } as const] : []),
    ...(mirror ? [{ icon: 'mirror', name: 'Mirrored', title: 'Mirrored on the way back up' } as const] : []),
  ];

  /**
   * Where the stage is: a heading and, under a preview, the note it's at. Between runs the heading
   * is the walk's, and the pattern and the fret it's walked from follow it as facts (see the markup).
   */
  const where = $derived.by((): { head: string; note?: string; walk?: true } => {
    if (runner.now >= 0) return { head: `Note ${runner.now + 1} of ${run.notes.length}` };
    if (drills.preview !== null) return { head: 'Preview', note: `note ${drills.preview + 1} of ${run.notes.length}` };
    if (running) return { head: 'Count-in' };
    return { head: 'Spider walk', walk: true };
  });
  const good = $derived(runner.results.length ? goodNotes(runner.results) : null);

  // A run or a preview is watched on the stage's neck, so the stage is brought into view for it.
  let stage: HTMLElement;
  $effect(() => {
    if (running || previewing) untrack(() => showWhole(stage));
  });
</script>

<!-- A walk's shape, drawn small: a dot for each finger (a column each) on its string (a row each, the lowest at the bottom). -->
{#snippet shapeMark(strings: SpiderShape)}
  <span class="shape-mark" aria-hidden="true"
    >{#each [3, 2, 1, 0] as string (string)}{#each FINGERS as finger (finger)}<span class:on={strings[finger - 1] === string}></span>{/each}{/each}</span
  >
{/snippet}

<main class="layout drills-view" id="drillsView" aria-label="Drills" hidden={navigation.view !== 'drills'}>
  <div class="main-col">
    <section class="card drills-stage" class:running id="drillsStage" aria-label="Spider walk" bind:this={stage}>
      <div class="drills-top">
        <div class="drills-line">
          <!-- The walk's facts each start at something that marks them: the order and the fret's number in the text's colour, the shape and each way back at the mark they have in a ladder's row. -->
          <span class="facts" id="drillsWhere"
            ><strong>{where.head}</strong
        <RunKey id="drillsLegend" neck across={!onOneString(pattern.strings)} />
            >{#if where.walk}{' '}<b>{spaced(pattern.order)}</b
              >{#if !onOneString(pattern.strings)}{' '}<span>{@render shapeMark(pattern.strings)}{shapeName(pattern.strings)?.toLowerCase() ?? 'custom shape'}</span
                >{/if}{#each waysBack(pattern) as { icon, name } (icon)}{' '}<span><Icon name={icon} />{name.toLowerCase()}</span>{/each}{' '}<span
                >from fret <b>{drills.picks.fret}</b></span
              >{:else if where.note}{' '}<span>{where.note}</span>{/if}</span
          >
          <span class="facts" id="drillsMeter"
            ><span><b>{bpm}</b> bpm</span> <span><b>{drills.picks.notes}</b></span> <span><b>{run.notes.length}</b> notes</span></span
          >
        </div>
      </div>
      <WalkNeck {runner} plan={run} {fingers} preview={drills.preview} id="drillsNeck" />
      <RunSay {runner} verdict={drills.verdict} neck id="drillsSay" />
      <button type="button" class="btn primary start" class:running id="drillsStart" onclick={() => drills.toggle()}>
        <StartIcon countdown={runner.countdown} />
        <span>{running ? 'Stop' : 'Start'}</span>
        <kbd aria-hidden="true">Space</kbd>
      </button>
      <div class="progress" aria-hidden="true">
        <div class="progress-fill" style:transform="scaleX({runner.progress.toFixed(4)})"></div>
      </div>
    </section>

    <section class="controls card drills-pattern" aria-label="Pattern">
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
      {#if !advanced}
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
            onpick={(order) => order && drills.set({ pattern: simplePattern(order) })}
          />
        </div>
      {/if}
      <button type="button" class="btn ghost drills-preview" id="drillsPreview" aria-pressed={previewing} disabled={running} onclick={() => drills.togglePreview()}>
        <Icon name={previewing ? 'stop' : 'play'} />{previewing ? 'Stop' : 'Preview'}
      </button>
      {#if advanced}<PatternPanel />{/if}
    </section>

    <section class="controls card run-options" aria-label="Drill settings">
      <div class="control">
        <span class="field-label" id="drillsFretLabel">Index finger on</span>
        <div class="stepper">
          <button
            type="button"
            class="btn icon"
            id="drillsFretDown"
            aria-label="Lower fret"
            disabled={running || drills.picks.fret <= MIN_DRILL_FRET}
            onclick={() => drills.set({ fret: drills.picks.fret - 1 })}>−</button
          >
          <output class="time-value" id="drillsFret" aria-labelledby="drillsFretLabel">Fret {drills.picks.fret}</output>
          <button
            type="button"
            class="btn icon"
            id="drillsFretUp"
            aria-label="Higher fret"
            disabled={running || drills.picks.fret >= MAX_DRILL_FRET}
            onclick={() => drills.set({ fret: drills.picks.fret + 1 })}>+</button
          >
        </div>
      </div>
      <div class="control">
        <span class="field-label" id="drillsNotesLabel">Notes to a click</span>
        <Dropdown
          id="drillsNotes"
          labelledby="drillsNotesLabel"
          value={drills.picks.notes}
          options={NOTE_VALUES.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))}
          disabled={running}
          onpick={(notes) => drills.set({ notes })}
        />
      </div>
      <div class="control drills-tempo">
        <span class="field-label ends" id="drillsTempoLabel"
          ><span>Tempo</span> <span class="note drills-tempo-note" class:off={!climbing} id="drillsTempoNote">on the ladder</span></span
        >
        <div class="stepper">
          <button
            type="button"
            class="btn icon"
            id="drillsSlower"
            aria-label="Slower"
            disabled={running || bpm <= MIN_BPM}
            onclick={() => drills.setBpm(bpm - BPM_STEP)}>−</button
          >
          <output class="time-value" id="drillsTempo" aria-labelledby="drillsTempoLabel">{bpm} bpm</output>
          <button
            type="button"
            class="btn icon"
            id="drillsFaster"
            aria-label="Faster"
            disabled={running || bpm >= MAX_BPM}
            onclick={() => drills.setBpm(bpm + BPM_STEP)}>+</button
          >
        </div>
      </div>
    </section>

    <section class="card drills-score" aria-labelledby="drillsScoreHeading">
      <div class="card-head">
        <h2 id="drillsScoreHeading">This run</h2>
      </div>
      <div class="score-stats">
        <div class="stat">
          <span class="stat-value" id="drillsGood">{good === null ? '–' : `${good}/${runner.results.length}`}</span><span class="stat-label"
            >Right &amp; in time</span
          >
        </div>
        <div class="stat"><span class="stat-value" id="drillsRuns">{drills.runs}</span><span class="stat-label">Runs</span></div>
      </div>
    </section>
  </div>

  <aside class="side-col">
    <section class="card drills-ladder" aria-labelledby="drillsLadderHeading">
      <div class="card-head">
        <h2 id="drillsLadderHeading">Tempo ladder</h2>
        <Legend id="drillsLadderInfo" info="About the tempo ladder">
          Two clean runs in a row raise the tempo by {BPM_STEP} bpm. A run that isn't clean lowers it by {BPM_STEP}. Each pattern, fret and note value keeps a tempo of its own.
        </Legend>
        <label class="switch">
          <input
            type="checkbox"
            role="switch"
            id="drillsLadderOn"
            aria-labelledby="drillsLadderHeading"
            checked={climbing}
            disabled={running}
            onchange={(e) => drills.useLadder(e.currentTarget.checked)}
          /><span class="track"></span>
        </label>
      </div>
      <!-- The ladder drawn, in place of words (those are in the i's popover): the rung you're on, the one above with a square to fill for each clean run it takes, and the one below, which a run that isn't clean drops to. -->
      <ol class="rungs" class:off={!climbing} id="drillsRungs" aria-hidden="true">
        {#if rung.bpm < MAX_BPM}
          <li class="rung" title="Two clean runs in a row: up {BPM_STEP} bpm">
            <Icon name="arrow-up" /><span>{rung.bpm + BPM_STEP} bpm</span>
            <span class="pips">{#each { length: CLEAN_TO_CLIMB }, i}<span class="pip" class:on={climbing && i < rung.clean}></span>{/each}</span>
          </li>
        {/if}
        <li class="rung now"><span class="rung-mark"></span><span>{rung.bpm} bpm</span></li>
        {#if rung.bpm > MIN_BPM}
          <li class="rung" title="A run that isn't clean: down {BPM_STEP} bpm">
            <Icon name="arrow-down" /><span>{rung.bpm - BPM_STEP} bpm</span>
            <span class="pip miss"><Icon name="cross" /></span>
          </li>
        {/if}
      </ol>
      <p class="ladder-climb sr-only">
        {#if climbing}
          <span id="drillsClean">{rung.clean} of {CLEAN_TO_CLIMB} clean runs, {bpm < MAX_BPM ? `then ${Math.min(bpm + BPM_STEP, MAX_BPM)} bpm` : `and ${MAX_BPM} bpm is the top`}</span>
        {:else}
          Runs are played at the tempo set, and leave the ladder as it is.
        {/if}
      </p>
      <div class="ladder-list">
        <span class="field-label" id="drillsLaddersLabel">Your ladders</span>
        <ul id="drillsLadders" aria-labelledby="drillsLaddersLabel">
          {#each rows as { exercise, rung: at, current, today } (ladderKey(exercise))}
            <li>
              <button
                type="button"
                class="ladder-row"
                aria-pressed={current}
                disabled={running}
                onclick={() => drills.set({ pattern: exercise.pattern, fret: exercise.fret, notes: exercise.notes })}
              >
                <span class="ladder-order"
                  >{spaced(exercise.pattern.order)}{#if !onOneString(exercise.pattern.strings)}{' '}{@render shapeMark(exercise.pattern.strings)}<span class="sr-only">{shapeName(exercise.pattern.strings) ?? 'custom shape'}</span>{/if}{#each waysBack(exercise.pattern) as { icon, name, title } (icon)}{' '}<span
                      class="way-mark"
                      {title}><Icon name={icon} /><span class="sr-only">{name}</span></span
                    >{/each}{#if today}{' '}<span class="badge">Today</span>{/if}</span
                >
                <span class="ladder-fret">fret {exercise.fret}</span>
                <span class="ladder-notes">{exercise.notes}</span>
                <span class="ladder-bpm">{at.bpm} bpm</span>
              </button>
            </li>
          {/each}
        </ul>
      </div>
    </section>
  </aside>
</main>
