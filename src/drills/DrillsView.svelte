<!--
  The Drills view, laid out as the Chords view is: the spider walk on the stage with Start, and
  the legend for the neck at its top right; what it's played in under it (the finger order, the
  fret, the note value, the tempo set by hand, and the ladder on or off), and how the run is going;
  beside them, the tempo ladder for each finger order from each fret, in the note value picked (see
  drills.svelte.ts).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { BPM_STEP, CLEAN_TO_CLIMB, goodNotes, MAX_BPM, MIN_BPM, NOTE_VALUES, SPIDER_FRET, START_BPM, TODAY_NOTES } from '../today/plan.ts';
  import { DRILL_FRETS } from './drills.ts';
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
        <Segmented
          id="drillsFret"
          aria-labelledby="drillsFretLabel"
          options={DRILL_FRETS.map((value) => ({ value, label: String(value), ariaLabel: `Fret ${value}` }))}
          value={drills.picks.fret}
          disabled={running}
          onpick={(fret) => drills.set({ fret })}
        />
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
        <span class="field-label" id="drillsTempoLabel">Tempo</span>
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
      <div class="control">
        <span class="field-label" id="drillsLadderLabel">Tempo ladder</span>
        <label class="switch" title="Two clean runs in a row and the click speeds up; a run that isn't clean slows it down">
          <input
            type="checkbox"
            role="switch"
            id="drillsLadderOn"
            aria-labelledby="drillsLadderLabel"
            checked={climbing}
            disabled={running}
            onchange={(e) => drills.useLadder(e.currentTarget.checked)}
          /><span class="track"></span><span>{climbing ? 'Speeds up when clean' : 'Off'}</span>
        </label>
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
        <div class="stat">
          <span class="stat-value" id="drillsClean">{climbing ? `${rung.clean}/${CLEAN_TO_CLIMB}` : '–'}</span><span class="stat-label">Clean in a row</span>
        </div>
        <div class="stat">
          <span class="stat-value">{climbing && bpm < MAX_BPM ? Math.min(bpm + BPM_STEP, MAX_BPM) : '–'}</span><span class="stat-label">Next tempo</span>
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
      <p class="hint">
        Each finger order, from each fret, in each note value, climbs on its own: two clean runs in a row and the click speeds up {BPM_STEP} bpm; a run
        that isn't clean slows it down. These are in {drills.picks.notes}. From fret {SPIDER_FRET} in {TODAY_NOTES} it's the ladder Today's Drills block
        climbs. Pick one to play it.
        {#if !climbing}<strong>The ladder is off:</strong> runs are played at the tempo set, and leave the ladder as it is.{/if}
      </p>
      <table class="ladder-table" id="drillsLadder">
        <thead>
          <tr>
            <th scope="col">Fret</th>
            {#each DRILL_FRETS as fret (fret)}<th scope="col" class:today={fret === SPIDER_FRET && drills.picks.notes === TODAY_NOTES}>{fret}</th>{/each}
          </tr>
        </thead>
        <tbody>
          {#each SPIDER_PATTERNS as pattern (pattern)}
            <tr>
              <th scope="row">{spaced(pattern)}</th>
              {#each DRILL_FRETS as fret (fret)}
                {@const at = ladder.rung({ kind: 'spider', pattern, fret, notes: drills.picks.notes })}
                <td>
                  <button
                    type="button"
                    class:climbed={at.bpm !== START_BPM || at.clean > 0}
                    aria-pressed={drills.picks.pattern === pattern && drills.picks.fret === fret}
                    aria-label="{spaced(pattern)} from fret {fret}: {at.bpm} bpm"
                    disabled={running}
                    onclick={() => drills.set({ pattern, fret })}>{at.bpm}</button
                  >
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </section>
  </aside>
</main>
