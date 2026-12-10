<!--
  The Drills view, laid out as the Chords view is: the spider walk on the stage with Start, and
  the legend for the neck at its top right; what it's played in under it (the finger order, the
  fret, the note value and the tempo), and how the run is going; beside them, the tempo ladder:
  on or off, the clean runs to its next step, and the ladders climbed (see drills.svelte.ts).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { BPM_STEP, CLEAN_TO_CLIMB, goodNotes, ladderKey, MAX_BPM, MIN_BPM, NOTE_VALUES } from '../today/plan.ts';
  import { climbed, ladderRows, MAX_DRILL_FRET, MIN_DRILL_FRET } from './drills.ts';
  import { drills } from './drills.svelte.ts';
  import { ladder } from '../today/ladder.svelte.ts';
  import { navigation } from '../app/navigation.svelte.ts';
  import { spiderFingers, SPIDER_PATTERNS } from '../today/exercises.ts';
  import RunKey from '../today/RunKey.svelte';
  import RunSay from '../today/RunSay.svelte';
  import Segmented from '../common/Segmented.svelte';
  import StartIcon from '../common/StartIcon.svelte';
  import WalkNeck from '../today/WalkNeck.svelte';
  import { showWhole } from '../common/in-view.ts';
  import type { NoteValue, SpiderPattern } from '../today/today.types.ts';

  const runner = drills.runner;
  const run = $derived(drills.run);
  const rung = $derived(drills.rung);
  const fingers = $derived(spiderFingers(drills.picks.fret, run.notes));
  const running = $derived(runner.running);
  const bpm = $derived(drills.bpm);
  const climbing = $derived(drills.picks.ladder);
  const spaced = (pattern: SpiderPattern) => [...pattern].join(' ');
  const rows = $derived(ladderRows(ladder.rungs, drills.exercise));

  const where = $derived.by(() => {
    if (runner.now >= 0) return `Note ${runner.now + 1} of ${run.notes.length}`;
    if (running) return 'Count-in';
    // No-break spaces: the finger order stays on one line, and a dot ends a line rather than starts one.
    return `Spider walk\u00a0· ${[...drills.picks.pattern].join('\u00a0')}\u00a0· from fret ${drills.picks.fret}`;
  });
  const good = $derived(runner.results.length ? goodNotes(runner.results) : null);

  let stage: HTMLElement;
  $effect(() => {
    if (running) untrack(() => showWhole(stage));
  });
</script>

<main class="layout drills-view" id="drillsView" aria-label="Drills" hidden={navigation.view !== 'drills'}>
  <div class="main-col">
    <section class="card drills-stage" class:running id="drillsStage" aria-label="Spider walk" bind:this={stage}>
      <div class="drills-top">
        <span id="drillsWhere">{where}</span>
        <span id="drillsMeter">{bpm} bpm · {drills.picks.notes} · {run.notes.length} notes</span>
        <RunKey id="drillsLegend" neck />
      </div>
      <WalkNeck {runner} plan={run} {fingers} id="drillsNeck" />
      <RunSay {runner} verdict={drills.verdict} {fingers} id="drillsSay" />
      <button type="button" class="btn primary start" class:running id="drillsStart" onclick={() => drills.toggle()}>
        <StartIcon countdown={runner.countdown} />
        <span>{running ? 'Stop' : 'Start'}</span>
        <kbd aria-hidden="true">Space</kbd>
      </button>
      <div class="progress" aria-hidden="true">
        <div class="progress-fill" style:transform="scaleX({runner.progress.toFixed(4)})"></div>
      </div>
    </section>

    <section class="controls card run-options" aria-label="Drill settings">
      <div class="control">
        <span class="field-label" id="drillsPatternLabel">Finger order</span>
        <Segmented
          id="drillsPattern"
          aria-labelledby="drillsPatternLabel"
          options={SPIDER_PATTERNS.map((value) => ({ value, label: spaced(value) }))}
          value={drills.picks.pattern}
          disabled={running}
          onpick={(pattern) => drills.set({ pattern })}
        />
      </div>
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
        <select id="drillsNotes" aria-labelledby="drillsNotesLabel" value={drills.picks.notes} disabled={running} onchange={(e) => drills.set({ notes: e.currentTarget.value as NoteValue })}>
          {#each NOTE_VALUES as value (value)}
            <option {value}>{value[0].toUpperCase() + value.slice(1)}</option>
          {/each}
        </select>
      </div>
      <div class="control">
        <span class="field-label" id="drillsTempoLabel">Tempo<span class="drills-tempo-note" class:off={!climbing} id="drillsTempoNote">{' · on the ladder'}</span></span>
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
      </div>
      <label class="switch">
        <input
          type="checkbox"
          role="switch"
          id="drillsLadderOn"
          aria-labelledby="drillsLadderHeading"
          checked={climbing}
          disabled={running}
          onchange={(e) => drills.useLadder(e.currentTarget.checked)}
        /><span class="track"></span><span>{climbing ? 'Speeds up when clean' : 'Off'}</span>
      </label>
      {#if climbing}
        <p class="ladder-climb">
          <span class="pips" aria-hidden="true">{#each { length: CLEAN_TO_CLIMB }, i}<span class="pip" class:on={i < rung.clean}></span>{/each}</span>
          <span id="drillsClean">{rung.clean} of {CLEAN_TO_CLIMB} clean runs, {bpm < MAX_BPM ? `then ${Math.min(bpm + BPM_STEP, MAX_BPM)} bpm` : `and ${MAX_BPM} bpm is the top`}</span>
        </p>
      {:else}
        <p class="ladder-climb">Runs are played at the tempo set, and leave the ladder as it is.</p>
      {/if}
      <p class="hint">Two clean runs in a row: up {BPM_STEP} bpm. A run that isn't clean: down {BPM_STEP}.</p>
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
                <span class="ladder-order">{spaced(exercise.pattern)}{#if today}{' '}<span class="badge">Today</span>{/if}</span>
                <span class="ladder-where">fret {exercise.fret} · {exercise.notes}</span>
                <span class="ladder-bpm">{at.bpm} bpm</span>
              </button>
            </li>
          {/each}
        </ul>
        {#if !rows.some((row) => climbed(row.rung))}<p class="hint" id="drillsLaddersEmpty">Ladders you climb are listed here.</p>{/if}
      </div>
    </section>
  </aside>
</main>
