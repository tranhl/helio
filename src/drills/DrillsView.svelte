<!--
  The Drills view, laid out as the Chords view is: the exercise on the stage (DrillsStage), the
  spider walk or a scale box, with Start. Under the stage, what both are played in (the note value
  and the tempo, each exercise remembering its own) and what the stage shows (the fingers' names
  under its neck), the tempo ladder (TempoLadder), how the run is
  going, and the runs played before (see history/DrillHistory.svelte); beside them, a panel for
  each exercise (SpiderPanel, ScalePanel), pressing anything in which puts it on the stage. On one
  column, the panels come between the run's settings and the ladder.
-->
<script lang="ts">
  import { BPM_STEP, goodNotes, MAX_BPM, MIN_BPM, notesName, noteValuesFor } from '../today/plan.ts';
  import { drills } from './drills.svelte.ts';
  import { navigation } from '../app/navigation.svelte.ts';
  import { runGrades } from './history/history.ts';
  import DrillHistory from './history/DrillHistory.svelte';
  import DrillsStage from './stage/DrillsStage.svelte';
  import Dropdown from '../ui/dropdown/Dropdown.svelte';
  import RunTab from './run-tab/RunTab.svelte';
  import RunRepeats from './run-repeats/RunRepeats.svelte';
  import RepeatsField from './repeats-field/RepeatsField.svelte';
  import ScalePanel from './scale-panel/ScalePanel.svelte';
  import SpiderPanel from './spider-panel/SpiderPanel.svelte';
  import TempoLadder from './tempo-ladder/TempoLadder.svelte';
  import Stepper from '../ui/stepper/Stepper.svelte';
  import Field from '../ui/field/Field.svelte';
  import Toggle from '../ui/toggle/Toggle.svelte';
  import Stat from '../ui/stat/Stat.svelte';
  import Card from '../ui/card/Card.svelte';

  const runner = drills.runner;
  const exercise = $derived(drills.exercise);
  const running = $derived(runner.running);
  const bpm = $derived(drills.bpm);
  const climbing = $derived(drills.picks.ladder);
  const good = $derived(runner.results.length ? goodNotes(runner.results) : null);
  /** The exercise as its stage reads it, as many times through as picked: each time, its passes, their groups and its notes. */
  const staged = $derived(drills.staged.run);
  const repeats = $derived(staged.repeats.length);
  /** The run last played to the end, for This run to write as tab, with how each note went as saved; null with none. New picks forget it, so it's the stage's exercise. */
  const played = $derived(drills.last ? { run: staged, grades: runGrades(drills.last) } : null);
</script>

<main class="layout parted" id="drillsView" aria-label="Drills" hidden={navigation.view !== 'drills'}>
  <div class="main-col main-head">
    <DrillsStage />

    <!-- What both exercises are played in, each remembering its own: these act on the one on the stage. A scale in threes has triplets among its note values, and nothing else does. -->
    <Card class="controls run-options" aria-label="Run settings">
      <Field label="Notes to a click" labelId="drillsNotesLabel">
        <Dropdown
          id="drillsNotes"
          labelledby="drillsNotesLabel"
          value={exercise.notes}
          options={noteValuesFor(exercise).map((value) => ({ value, label: notesName(value) }))}
          disabled={running}
          onpick={(notes) => drills.setNotes(notes)}
        />
      </Field>
      <Field label="Tempo" labelId="drillsTempoLabel" class="drills-tempo">
        {#snippet note()}<span class="note drills-tempo-note" class:off={!climbing} id="drillsTempoNote">on the ladder</span>{/snippet}
        <Stepper
          less={{ id: 'drillsSlower', label: 'Slower', disabled: running || bpm <= MIN_BPM, onclick: () => drills.setBpm(bpm - BPM_STEP) }}
          more={{ id: 'drillsFaster', label: 'Faster', disabled: running || bpm >= MAX_BPM, onclick: () => drills.setBpm(bpm + BPM_STEP) }}
        >
          <output class="time-value" id="drillsTempo" aria-labelledby="drillsTempoLabel">{bpm} bpm</output>
        </Stepper>
      </Field>
      <RepeatsField />
      <!-- What the stage shows, for both exercises alike, and during a run too. -->
      <Field label="Show" labelId="drillsShowLabel">
        <div class="toggles" role="group" aria-labelledby="drillsShowLabel">
          <Toggle
            id="drillsShowFingers"
            text="Fingers"
            title="Under the neck, the finger that plays each fret"
            checked={drills.picks.fingers}
            onchange={(on) => drills.showFingers(on)}
          />
        </div>
      </Field>
    </Card>
  </div>

  <aside class="side-col">
    <SpiderPanel />
    <ScalePanel />
  </aside>

  <div class="main-col main-rest">
    <TempoLadder />

    <Card class="drills-score" aria-labelledby="drillsScoreHeading">
      {#snippet head()}
        <h2 id="drillsScoreHeading">This run</h2>
      {/snippet}
      <div class="score-stats">
        <Stat id="drillsGood" value={good === null ? '–' : `${good}/${runner.results.length}`} label="Right & in time" />
        <Stat id="drillsRuns" value={drills.runs} label="Runs" />
      </div>
      {#if played && repeats > 1}<RunRepeats {...played} id="drillsRunTab" />{:else if played}<RunTab {...played} id="drillsRunTab" />{/if}
    </Card>

    <DrillHistory />
  </div>
</main>
