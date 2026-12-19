<!--
  The Drills stage: the exercise on it, the spider walk or a scale box, with Start, and the legend
  for the stage at its top right. It reads the exercise as it's played (see repeatRun): a line
  naming the pass at the hand (the walk's time across the strings, a scale's way up or down), the
  neck holding the whole run with the group being played and the next standing out, and under it
  the finger for each fret where the player has them shown, the run as tab
  moving under a line that stands still (TabStrip), and the map of its groups (WalkMap). A run
  played several times through is the whole run on the tab, the time through at the line on the
  neck and the map, which time it is said over the neck, and how long it is in time beside its
  notes (see repeats.ts).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { SCALE_PATTERN_NAMES, onOneString, shapeName } from '../../today/exercises.ts';
  import { spaced, stopAt, waysBack } from '../drills.ts';
  import { neckSpan } from '../repeats.ts';
  import { formatClock } from '../../common/format.ts';
  import { drills, PREVIEW_STEP_MS } from '../drills.svelte.ts';
  import { gradeNote } from '../../today/timing.ts';
  import { showWhole } from '../../common/in-view.ts';
  import { boxIn, FINGERS, fingersOf } from '../../learn/scale/scale.ts';
  import Icon from '../../ui/icon/Icon.svelte';
  import PassName from '../pass-name/PassName.svelte';
  import RunKey from '../../today/run-key/RunKey.svelte';
  import RunSay from '../../today/run-say/RunSay.svelte';
  import ShapeMark from '../shape-mark/ShapeMark.svelte';
  import StartButton from '../../ui/start-button/StartButton.svelte';
  import TabStrip from './tab-strip/TabStrip.svelte';
  import WalkMap from './walk-map/WalkMap.svelte';
  import WalkNeck from './walk-neck/WalkNeck.svelte';
  import Button from '../../ui/button/Button.svelte';
  import Card from '../../ui/card/Card.svelte';
  import ProgressBar from '../../ui/progress-bar/ProgressBar.svelte';

  const runner = drills.runner;
  const exercise = $derived(drills.exercise);
  const run = $derived(drills.run);
  const neck = $derived(drills.staged.neck);
  const running = $derived(runner.running);
  const bpm = $derived(drills.bpm);
  const previewing = $derived(drills.preview !== null);
  /**
   * Where the stage is: a heading and, under a preview, the note it's at. Between runs the heading
   * is the exercise's, its facts following it (see the markup): the walk's pattern and the fret
   * it's walked from, or the scale's key, box and pattern.
   */
  const where = $derived.by((): { head: string; note?: string; between?: true } => {
    if (runner.now >= 0) return { head: `Note ${runner.now + 1} of ${run.notes.length}` };
    if (drills.preview !== null) return { head: 'Preview', note: `note ${drills.preview + 1} of ${staged.repeats[0].notes.length}` };
    if (running) return { head: 'Count-in' };
    return { head: exercise.kind === 'spider' ? 'Spider walk' : 'Scale', between: true };
  });
  /** The exercise as its stage reads it, as many times through as picked: each time, its passes, their groups and its notes. */
  const staged = $derived(drills.staged.run);
  const repeats = $derived(staged.repeats.length);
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
  /**
   * The finger that plays each fret, named under the neck where the player has them shown: a
   * scale's box's, or the walk's four from the index finger's fret, which up the neck is the
   * fret of the pass at the line.
   */
  const fingers = $derived.by(() => {
    if (!drills.picks.fingers) return null;
    if (exercise.kind === 'scale') return fingersOf(boxIn(exercise.box, exercise.key));
    return Object.fromEntries(FINGERS.map((finger, i) => [pass.from + i, finger]));
  });
  /** Up the neck, the fret the hand goes to next; null where it stays. */
  const turn = $derived(next && next.from !== pass.from ? next.from : null);
  /** The notes on the neck: the time through at the line, and the group after it across the join (see neckSpan). */
  const repeatAt = $derived(pass.repeat);
  const shown = $derived(neckSpan(staged, staged.repeats[repeatAt].notes[0].i));
  /** The note the stage's neck shows as the one to play: the preview's, or with nothing played, the one at the line; null for a run's, played or under way. */
  const neckAt = $derived(previewing ? drills.preview : free && !runner.results.length ? at : null);

  // A run or a preview is watched on the stage's neck, so the stage is brought into view for it.
  let stage = $state<HTMLElement>(); // bound by Card
  $effect(() => {
    if (running || previewing) untrack(() => stage && showWhole(stage));
  });
</script>

<Card hero class={['drills-stage', { running }]} id="drillsStage" aria-label={exercise.kind === 'spider' ? 'Spider walk' : 'Scale'} bind:element={stage}>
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
      <!-- Played several times through, how long the run is, the count-in left out. -->
      <span class="facts" id="drillsMeter"
        ><span><b>{bpm}</b> bpm</span> <span><b>{exercise.notes}</b></span> <span><b>{run.notes.length}</b> notes</span>{#if repeats > 1}{' '}<span
            id="drillsLength"
            title="How long the run is, after the count-in"><b>{formatClock(run.notes.length * run.slot)}</b></span
          >{/if}</span
      >
    </div>
    <RunKey id="drillsLegend" neck={exercise.kind === 'scale' ? 'scale' : 'walk'} fingers={fingers !== null} />
  </div>
  <!-- The neck, the tab and the map, one under the other; on a phone on its side the tab and the map alone, and held upright once the run is over. -->
  <div class="drills-run" class:over>
    <!-- Where the hand is, in words, and at the right which time through it is and up the neck the fret the index finger goes to when the walk next turns; none once the run is over. -->
    {#if !over}
      <p class="ends drills-pos" id="drillsPos">
        <span><PassName {pass} /></span>{#if repeats > 1}{' '}<span class="facts"
            ><span id="drillsRepeat">Repeat <b>{pass.repeat + 1}</b> of {repeats}</span>{#if turn !== null}{' '}<span>Next turn: fret <b>{turn}</b></span>{/if}</span
          >{:else if turn !== null}{' '}<span>Next turn: fret <b>{turn}</b></span>{/if}
      </p>
    {/if}
    <WalkNeck {runner} plan={run} neckNotes={neck} name={named.neck} numbered={named.numbered} {fingers} preview={neckAt} {shown} tally id="drillsNeck" />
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
  <RunSay {runner} verdict={drills.verdict} notes={exercise.notes} neck id="drillsSay" />
  <!-- The stage's foot: Start, and at its right end Preview, which steps the neck through the notes of what's on the stage. -->
  <div class="drills-foot">
    <StartButton {running} countdown={runner.countdown} id="drillsStart" onclick={() => drills.toggle()} />
    <Button variant="ghost" class="drills-preview" id="drillsPreview" aria-pressed={previewing} disabled={running} onclick={() => drills.togglePreview()}>
      <Icon name={previewing ? 'stop' : 'play'} />{previewing ? 'Stop' : 'Preview'}
    </Button>
  </div>
  <ProgressBar value={runner.progress} />
</Card>
