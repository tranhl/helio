<!--
  The Drills view, laid out as the Chords view is: the exercise on the stage, the spider walk or
  a scale box, with Start, and the legend for the stage at its top right. The stage reads the
  exercise as it's played (see stageRun): a line naming the pass at the hand (the walk's time
  across the strings, a scale's way up or down), the neck holding the whole run with the group
  being played and the next standing out, the run as tab moving under a line that stands still
  (TabStrip), and the map of its groups (WalkMap). Under the stage, what both
  are played in (the note value and the tempo, each exercise remembering its own), the tempo ladder,
  how the run is going, and the runs played before (see history/DrillHistory.svelte); beside
  them, a panel for each exercise (SpiderPanel, ScalePanel), pressing anything in which puts it
  on the stage. On one column, the panels come between the run's settings and the ladder. The
  ladder: on or off, the rung you're on between the one below and the one above, and the ladders
  climbed, both exercises', any of which puts its exercise on the stage (see drills.svelte.ts).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { BPM_STEP, CLEAN_TO_CLIMB, goodNotes, ladderKey, MAX_BPM, MESSY_TO_DROP, MIN_BPM, NOTE_VALUES } from '../today/plan.ts';
  import { ladderRows, SCALE_PATTERN_WORDS, stopAt, waysBack } from './drills.ts';
  import { drills, PREVIEW_STEP_MS } from './drills.svelte.ts';
  import { ladder } from '../today/ladder.svelte.ts';
  import { today } from '../today/today.svelte.ts';
  import { navigation } from '../app/navigation.svelte.ts';
  import { neckNotes, onOneString, SCALE_PATTERN_NAMES, shapeName, stageRun } from '../today/exercises.ts';
  import { runGrades } from './history/history.ts';
  import { gradeNote } from '../today/timing.ts';
  import DrillHistory from './history/DrillHistory.svelte';
  import Dropdown from '../common/Dropdown.svelte';
  import Icon from '../common/Icon.svelte';
  import Legend from '../common/Legend.svelte';
  import PassName from './PassName.svelte';
  import RunKey from '../today/RunKey.svelte';
  import RunTab from './RunTab.svelte';
  import RunSay from '../today/RunSay.svelte';
  import ScalePanel from './ScalePanel.svelte';
  import ShapeMark from './ShapeMark.svelte';
  import SpiderPanel from './SpiderPanel.svelte';
  import StartIcon from '../common/StartIcon.svelte';
  import TabStrip from './TabStrip.svelte';
  import WalkMap from './WalkMap.svelte';
  import WalkNeck from '../today/WalkNeck.svelte';
  import { showWhole } from '../common/in-view.ts';
  import type { FingerOrder } from '../today/today.types.ts';

  const runner = drills.runner;
  const exercise = $derived(drills.exercise);
  const run = $derived(drills.run);
  const rung = $derived(drills.rung);
  const neck = $derived(neckNotes(exercise));
  const running = $derived(runner.running);
  const bpm = $derived(drills.bpm);
  const climbing = $derived(drills.picks.ladder);
  const previewing = $derived(drills.preview !== null);
  const spaced = (order: FingerOrder) => [...order].join(' ');
  const rows = $derived(ladderRows(ladder.rungs, exercise, today.learned.boxes));

  /**
   * Where the stage is: a heading and, under a preview, the note it's at. Between runs the heading
   * is the exercise's, its facts following it (see the markup): the walk's pattern and the fret
   * it's walked from, or the scale's key, box and pattern.
   */
  const where = $derived.by((): { head: string; note?: string; between?: true } => {
    if (runner.now >= 0) return { head: `Note ${runner.now + 1} of ${run.notes.length}` };
    if (drills.preview !== null) return { head: 'Preview', note: `note ${drills.preview + 1} of ${run.notes.length}` };
    if (running) return { head: 'Count-in' };
    return { head: exercise.kind === 'spider' ? 'Spider walk' : 'Scale', between: true };
  });
  const good = $derived(runner.results.length ? goodNotes(runner.results) : null);
  /** The exercise as its stage reads it: each pass, its groups and its notes. */
  const staged = $derived(stageRun(exercise));
  /** The run last played to the end, for This run to write as tab, with how each note went as saved; null with none. New picks forget it, so it's the stage's exercise. */
  const played = $derived(drills.last ? { run: staged, grades: runGrades(drills.last) } : null);
  /** The stage's names for what's on it, for a screen reader: the neck's, what its squares' numbers say, the tab's and the map's. */
  const named = $derived(
    exercise.kind === 'spider'
      ? { neck: 'The spider walk', numbered: "by when it's played in its group of four", tab: 'The walk', map: "The walk's groups of four" }
      : { neck: `Box ${exercise.box} of ${exercise.key.name} major`, numbered: 'by its place in the scale', tab: 'The scale', map: "The scale's groups" },
  );
  /** With no run or preview under way, the player moves the strip and its map, and the neck shows the group at the line. */
  const free = $derived(!running && !previewing);
  /** A run played, or stopped, and nothing since: the neck counts each place, and the strip stops on the first note that went wrong. */
  const over = $derived(free && runner.results.length > 0);
  const graded = $derived(runner.results.map(gradeNote));
  /** The note at the strip's line: the run's or the preview's; between them the one the player brought there, else where the run stopped, else the first. */
  const at = $derived(Math.min(run.notes.length - 1, drills.preview ?? (running ? Math.max(0, runner.now) : (drills.looking ?? (over ? stopAt(graded) : 0)))));
  /** How each note went, as the stage colours it: graded once heard, or once the clock is well past it or the run is over; nothing in a preview. */
  const grades = $derived(previewing ? [] : graded.map((grade, i) => (runner.results[i].heard || !running || i < runner.now - 1 ? grade : '')));
  /** The pass at the line, and the one after it. */
  const pass = $derived(staged.passes[staged.notes[at].pass]);
  const next = $derived(staged.passes[pass.i + 1]);
  /** The note the stage's neck shows as the one to play: the preview's, or with nothing played, the one at the line; null for a run's, played or under way. */
  const neckAt = $derived(previewing ? drills.preview : free && !runner.results.length ? at : null);

  // A run or a preview is watched on the stage's neck, so the stage is brought into view for it.
  let stage: HTMLElement;
  $effect(() => {
    if (running || previewing) untrack(() => showWhole(stage));
  });
</script>

<main class="layout drills-view" id="drillsView" aria-label="Drills" hidden={navigation.view !== 'drills'}>
  <div class="main-col drills-head">
    <section class="card drills-stage" class:running id="drillsStage" aria-label={exercise.kind === 'spider' ? 'Spider walk' : 'Scale'} bind:this={stage}>
      <div class="drills-top">
        <div class="drills-line">
          <!-- The facts each start at something that marks them: the walk's order and the fret's number in the text's colour, its shape and each way back at the mark they have in a ladder's tile, up the neck in words, a fact of its own, so the line breaks before the fret where it must; the scale's key and box number. -->
          <span class="facts" id="drillsWhere"
            ><strong>{where.head}</strong
            >{#if where.between && exercise.kind === 'spider'}{' '}<b>{spaced(exercise.pattern.order)}</b
              >{#if !onOneString(exercise.pattern.strings)}{' '}<span
                  ><ShapeMark strings={exercise.pattern.strings} />{shapeName(exercise.pattern.strings)?.toLowerCase() ?? 'custom shape'}</span
                >{/if}{#each waysBack(exercise.pattern) as { icon, name } (icon)}{' '}<span><Icon name={icon} />{name.toLowerCase()}</span>{/each}{#if exercise.pattern.upTheNeck}{' '}<span>up the neck</span>{/if}{' '}<span
                >from fret <b>{exercise.fret}</b></span
              >{:else if where.between && exercise.kind === 'scale'}{' '}<span><b>{exercise.key.name}</b> major</span>{' '}<span>box <b>{exercise.box}</b></span
              >{' '}<span>{SCALE_PATTERN_NAMES[exercise.pattern]}</span>{:else if where.note}{' '}<span>{where.note}</span>{/if}</span
          >
          <span class="facts" id="drillsMeter"
            ><span><b>{bpm}</b> bpm</span> <span><b>{exercise.notes}</b></span> <span><b>{run.notes.length}</b> notes</span></span
          >
        </div>
        <RunKey id="drillsLegend" neck={exercise.kind === 'scale' ? 'scale' : 'walk'} />
      </div>
      <!-- The neck, the tab and the map, one under the other; on a phone on its side the tab and the map alone, and held upright once the run is over. -->
      <div class="drills-run" class:over>
        <!-- Where the hand is, in words, and up the neck the fret the index finger goes to when the walk next turns; none once the run is over. -->
        {#if !over}
          <p class="ends drills-pos" id="drillsPos">
            <span><PassName {pass} /></span>{#if next && next.from !== pass.from}{' '}<span>Next turn: fret <b>{next.from}</b></span>{/if}
          </p>
        {/if}
        <WalkNeck {runner} plan={run} neckNotes={neck} name={named.neck} numbered={named.numbered} preview={neckAt} tally id="drillsNeck" />
        <TabStrip
          run={staged}
          name={named.tab}
          {grades}
          {at}
          place={previewing ? drills.previewPlace : running ? runner.place : at}
          slot={previewing ? PREVIEW_STEP_MS : run.slot * 1000}
          {over}
          onlook={free ? (note) => drills.look(note) : null}
          id="drillsTab"
        />
        <WalkMap run={staged} name={named.map} {grades} {at} onpick={free ? (group) => drills.look(staged.groups[group].notes[0].i) : null} id="drillsMap" />
      </div>
      <RunSay {runner} verdict={drills.verdict} neck id="drillsSay" />
      <!-- The stage's foot: Start, and at its right end Preview, which steps the neck through the notes of what's on the stage. -->
      <div class="drills-foot">
        <button type="button" class="btn primary start" class:running id="drillsStart" onclick={() => drills.toggle()}>
          <StartIcon countdown={runner.countdown} />
          <span>{running ? 'Stop' : 'Start'}</span>
          <kbd aria-hidden="true">Space</kbd>
        </button>
        <button type="button" class="btn ghost drills-preview" id="drillsPreview" aria-pressed={previewing} disabled={running} onclick={() => drills.togglePreview()}>
          <Icon name={previewing ? 'stop' : 'play'} />{previewing ? 'Stop' : 'Preview'}
        </button>
      </div>
      <div class="progress" aria-hidden="true">
        <div class="progress-fill" style:transform="scaleX({runner.progress.toFixed(4)})"></div>
      </div>
    </section>

    <!-- What both exercises are played in, each remembering its own: these act on the one on the stage. -->
    <section class="controls card run-options" aria-label="Run settings">
      <div class="control">
        <span class="field-label" id="drillsNotesLabel">Notes to a click</span>
        <Dropdown
          id="drillsNotes"
          labelledby="drillsNotesLabel"
          value={exercise.notes}
          options={NOTE_VALUES.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))}
          disabled={running}
          onpick={(notes) => drills.setNotes(notes)}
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
  </div>

  <aside class="side-col">
    <SpiderPanel />
    <ScalePanel />
  </aside>

  <div class="main-col drills-rest">
    <section class="card drills-ladder" aria-labelledby="drillsLadderHeading">
      <div class="card-head">
        <h2 id="drillsLadderHeading">Tempo ladder</h2>
        <Legend id="drillsLadderInfo" info="About the tempo ladder">
          Two clean runs in a row raise the tempo by {BPM_STEP} bpm. Two in a row that aren't clean lower it by {BPM_STEP}. Each spider walk keeps a tempo of its own for its pattern, fret and note
          value, and each scale for its box, pattern, key and note value.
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
                      >{/each}{#if todays}{' '}<span class="badge">Today</span>{/if}</span
                  >
                  <!-- Up the neck, said before the fret, breaking between the two where there's no room for both. -->
                  <span class="ladder-fret"
                    >{#if row.pattern.upTheNeck}<span>up the neck</span>{' '}{/if}<span>{row.pattern.upTheNeck ? 'from ' : ''}fret {row.fret}</span></span
                  >
                {:else}
                  <span class="ladder-order">Box {row.box} {SCALE_PATTERN_WORDS[row.pattern]}{#if todays}{' '}<span class="badge">Today</span>{/if}</span>
                  <span class="ladder-fret">{row.key.name} major</span>
                {/if}
                <span class="ladder-notes">{row.notes}</span>
                <span class="ladder-bpm">{at.bpm} bpm</span>
              </button>
            </li>
          {/each}
        </ul>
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
      {#if played}<RunTab {...played} id="drillsRunTab" />{/if}
    </section>

    <DrillHistory />
  </div>
</main>
