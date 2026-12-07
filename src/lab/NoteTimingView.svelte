<!--
  The Note timing view (dev only): the spider walk played with the click, each note timed and
  its pitch checked, and the runs so far to compare tempos (see note-timing.svelte.ts).
-->
<script lang="ts">
  import { navigation } from '../app/navigation.svelte.ts';
  import { noteTiming as lab } from './note-timing.svelte.ts';
  import { STRING_LABELS } from '../learn/scale/scale.ts';
  import NoteStrip from '../today/NoteStrip.svelte';
  import Segmented from '../common/Segmented.svelte';

  const FINGERS = ['index finger', 'middle finger', 'ring finger', 'pinky'];
  const SUBDIVISIONS = [
    { value: 1, label: 'Quarters' },
    { value: 2, label: 'Eighths' },
    { value: 4, label: 'Sixteenths' },
  ];
  const FRETS = [
    { value: 1, label: 'Fret 1' },
    { value: 5, label: 'Fret 5' },
  ];
  const BPM = { min: 40, max: 160, step: 4 };

  const run = lab.runner;
  const plan = $derived(lab.plan);
  const next = $derived(run.now >= 0 ? run.results[run.now]?.note : null);
  const last = $derived(lab.runs[0] ?? null);
  const ms = (value: number | null) => (value === null ? '–' : `${value} ms`);
  let copied = $state(false);

  async function copy() {
    await navigator.clipboard.writeText(JSON.stringify(lab.runs, null, 2));
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }
</script>

<main class="learn-view timing-view" id="timingView" aria-label="Note timing" hidden={navigation.view !== 'timing'}>
  <div class="learn-head">
    <span class="kicker">Prototype · dev only</span>
    <h1 class="learn-title small">Note timing</h1>
    <p class="learn-lede">
      Can the app time single notes, fast enough for daily exercises? Play the spider walk with the click, one finger to a fret, picking every note: index
      to pinky on each string, from the low E to the high e. Then move your hand up a fret and walk back, pinky to index on each string, from the high e to
      the low E. The run ends there.
    </p>
  </div>

  <section class="lesson-part scale-part" aria-labelledby="timingRunTitle">
    <div class="play-row">
      <div class="stepper" role="group" aria-label="Tempo">
        <button type="button" class="btn icon" aria-label="Slower" disabled={run.running || lab.bpm <= BPM.min} onclick={() => lab.set({ bpm: lab.bpm - BPM.step })}>−</button>
        <output id="timingBpm">{lab.bpm} bpm</output>
        <button type="button" class="btn icon" aria-label="Faster" disabled={run.running || lab.bpm >= BPM.max} onclick={() => lab.set({ bpm: lab.bpm + BPM.step })}>+</button>
      </div>
      <Segmented
        id="timingPerBeat"
        aria-label="Notes to each click"
        options={SUBDIVISIONS}
        value={lab.perBeat}
        disabled={run.running}
        onpick={(perBeat) => lab.set({ perBeat })}
      />
      <Segmented id="timingFret" aria-label="Index finger on" options={FRETS} value={lab.fret} disabled={run.running} onpick={(fret) => lab.set({ fret })} />
      <span class="spacer"></span>
      <span class="field-label">{Math.round(plan.slot * 1000)} ms a note</span>
      <button type="button" class="btn primary" id="timingStart" onclick={() => lab.toggle()}>{run.running ? 'Stop' : 'Start'}</button>
    </div>
    <h2 class="run-title" id="timingRunTitle">Spider walk · {plan.notes.length} notes</h2>
    <NoteStrip runner={run} {plan} id="timingStrip" />
    <p class="say" id="timingSay" aria-live="polite">
      {#if next}
        Now: {STRING_LABELS[next.string]} string, fret {next.fret}, {FINGERS[next.fret - lab.fret - (run.now >= plan.notes.length / 2 ? 1 : 0)]}.
      {:else if run.running}
        Count in: {plan.notes.length} notes start on the next first beat.
      {:else if last}
        {last.bpm} bpm, {SUBDIVISIONS.find((s) => s.value === last.perBeat)?.label.toLowerCase()}: {last.summary.right} of {last.summary.notes} right,
        typically {ms(last.summary.medianError)} off the click.
      {:else}
        Press Start: four clicks count you in.
      {/if}
      {#if run.status}<span class="hint">{run.status}</span>{/if}
    </p>
    <p class="key-note">
      Each box is a note, numbered by fret. Green: within 30 ms of the click. Blue: within 60 ms. Yellow: further off. Red: the wrong note. Red outline:
      not heard.
    </p>
  </section>

  <section class="lesson-part scale-part" aria-labelledby="timingRunsTitle">
    <div class="play-row">
      <h2 class="run-title" id="timingRunsTitle">Runs</h2>
      <span class="spacer"></span>
      <button type="button" class="btn small" disabled={!lab.runs.length} onclick={copy}>{copied ? 'Copied' : 'Copy as JSON'}</button>
    </div>
    {#if lab.runs.length}
      <table class="timing-runs" id="timingRuns">
        <thead>
          <tr>
            <th>Tempo</th><th>Notes</th><th>Right</th><th>Heard</th><th>Off the click</th><th>Average</th><th>Spread</th><th>Known after</th><th>Extra</th>
          </tr>
        </thead>
        <tbody>
          {#each lab.runs as kept, i (i)}
            <tr>
              <td>{kept.bpm} bpm</td>
              <td>{SUBDIVISIONS.find((s) => s.value === kept.perBeat)?.label}</td>
              <td>{kept.summary.right}/{kept.summary.notes}</td>
              <td>{kept.summary.found}</td>
              <td>{ms(kept.summary.medianError)}</td>
              <td>{ms(kept.summary.meanOffset)}</td>
              <td>{ms(kept.summary.spread)}</td>
              <td>{ms(kept.summary.medianLag)}</td>
              <td>{kept.summary.extras}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
    <p class="key-note">
      Off the click: the typical distance either side. Average: below 0 is ahead of the click. Spread: how much it varies. Known after: how long after a note
      the app knew its time and pitch. Extra: notes heard that weren't in the walk, the count-in included. Copy as JSON gives every note of every run, and
      when each extra came and its pitch.
    </p>
  </section>
</main>
