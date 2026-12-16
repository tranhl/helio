<!-- A box lesson's run, up and back down: each box's clean runs, the strip filling in as the run is played, the next note to play or what went wrong, and once the boxes are learned, the way on (`onward`). -->
<script lang="ts">
  import { BOX_LESSONS, boxDrill as drill, CLEAN_RUNS } from '../box-drill.svelte.ts';
  import { degreeOf, G_MAJOR, noteName, ORDINALS, STRING_LABELS } from '../../scale.ts';
  import Check from '../../../../ui/check/Check.svelte';
  import Button from '../../../../ui/button/Button.svelte';

  interface Props {
    onward: { href: string; label: string };
  }

  let { onward }: Props = $props();

  const boxes = $derived(BOX_LESSONS[drill.lesson]);
  const next = $derived(drill.run[drill.at]);
  const name = (midi: number) => noteName(midi, G_MAJOR);
  const learned = $derived(boxes.every((b) => drill.cleanRuns(b) >= CLEAN_RUNS));
</script>

<section class="lesson-part scale-part" aria-labelledby="runTitle">
  <div class="play-row">
    <h2 class="run-title" id="runTitle">Up and back down</h2>
    <span class="spacer"></span>
    {#each boxes as b (b)}
      <span class="clean-runs" class:learned={drill.cleanRuns(b) >= CLEAN_RUNS} id="boxClean{b}">
        {#if drill.cleanRuns(b) >= CLEAN_RUNS}<Check />{/if}{boxes.length > 1 ? `Box ${b}: ` : 'Clean runs '}<strong
          >{Math.min(drill.cleanRuns(b), CLEAN_RUNS)} of {CLEAN_RUNS}</strong
        >
      </span>
    {/each}
  </div>
  <div class="run-strip bars" id="boxRun" role="img" aria-label="{drill.at} of {drill.run.length} notes played">
    {#each drill.run as _, i (i)}<span class:done={i < drill.at} class:next={i === drill.at}></span>{/each}
  </div>
  {#if drill.feedback}
    <p class="say wrong" id="boxSay">{drill.feedback}</p>
  {:else}
    <p class="say" class:good={drill.ended?.clean && drill.at <= 1} id="boxSay" aria-live="polite">
      {#if drill.ended && drill.at <= 1}
        {drill.ended.clean ? 'A clean run. ' : `Run done, with ${drill.ended.wrong} wrong note${drill.ended.wrong > 1 ? 's' : ''}. `}Keep going: up again.
      {/if}
      Next: {name(next.midi)}, {STRING_LABELS[next.string]} string, fret {next.fret} (the {ORDINALS[degreeOf(next.midi, G_MAJOR) - 1]} note of the scale).
    </p>
  {/if}
  <p class="key-note">
    Start on the box's lowest note, on the low E string (it isn't always the root), and play every note in turn up to its highest, on the high e string, then
    back down. Go as slowly as you like; the strip above fills in as you play. A wrong note doesn't stop the run: find the right one and carry on. A run with
    no wrong notes is a clean run, and {CLEAN_RUNS} clean runs learn the box.
  </p>
  {#if learned}
    <div class="play-row">
      <span class="heard-badge" id="boxLearned"><Check />{boxes.length > 1 ? 'All three learned' : `Box ${drill.box} learned`}</span>
      <span class="spacer"></span>
      <Button variant="primary" href={onward.href} id="boxNextLesson">{onward.label}</Button>
    </div>
  {/if}
</section>
