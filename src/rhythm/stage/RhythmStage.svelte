<!--
  The Rhythm view's stage: the chord for this bar (and the next), the lane of strums with the
  one being played, Start, and after a run how it went; at its top right, the legend for the
  colours of the lane and the results.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { CHORD_MAP, chordOf } from '../../common/chords/chords.ts';
  import { chordDiagramSVG } from '../../common/chords/diagram.ts';
  import { SIXTEENTHS } from '../rhythm.ts';
  import { rhythm } from '../rhythm.svelte.ts';
  import { settings } from '../../settings/settings.svelte.ts';
  import Check from '../../ui/check/Check.svelte';
  import Icon from '../../ui/icon/Icon.svelte';
  import IconText from '../../ui/icon-text/IconText.svelte';
  import StartButton from '../../ui/start-button/StartButton.svelte';
  import RhythmKey from '../key/RhythmKey.svelte';
  import RhythmResults from './results/RhythmResults.svelte';
  import { barText, counts, slotIcon, slotLabel } from '../text.ts';
  import { showWhole } from '../../common/in-view.ts';
  import Card from '../../ui/card/Card.svelte';
  import ProgressBar from '../../ui/progress-bar/ProgressBar.svelte';

  const position = $derived(rhythm.running ? rhythm.position : null);
  const done = $derived(!rhythm.running && rhythm.result !== null);
  const pattern = $derived(rhythm.pattern);
  const labels = $derived(counts(pattern.slots.length));

  // The chord for the bar on show (before a run: the first), and the one after it.
  const bars = $derived.by((): [string, string | undefined] => {
    if (position) return [position.bars[position.shownBar].chordId, position.bars[position.shownBar + 1]?.chordId];
    const { chords } = rhythm.progression;
    return [chords[0], chords[1]];
  });
  const chord = $derived(chordOf(bars[0]));
  const next = $derived(bars[1] ? CHORD_MAP.get(bars[1]) : null);

  const where = $derived.by(() => {
    if (position) {
      if (position.counting) return 'Count-in';
      return position.over ? 'Last bar' : `Bar ${position.bar + 1} of ${position.bars.length}`;
    }
    if (rhythm.running || done) return '';
    return `${rhythm.progression.label}, ${settings.repeats}× through`;
  });

  const last = $derived(rhythm.running ? rhythm.lastBar : null);

  const slotClass = (i: number) => {
    const slot = position?.slots[i];
    const strum = slot ? slot.strum : Boolean(pattern.slots[i]);
    return ['slot', labels[i].beat ? 'on' : 'off', strum ? 'strum' : '', slot?.now ? 'now' : '', slot?.grade ?? ''].join(' ').trim();
  };

  let stage = $state<HTMLElement>(); // bound by Card
  $effect(() => {
    if (rhythm.running) untrack(() => stage && showWhole(stage));
  });
</script>

<Card
  hero
  class={['rhythm-stage', { running: rhythm.running, counting: position?.counting, done }]}
  id="rhythmStage"
  aria-label="Rhythm"
  data-downbeat={rhythm.downbeat ?? undefined}
  bind:element={stage}
>
  <div class="rhythm-top">
    <span class="rhythm-where" id="rhythmWhere">{where}</span>
    <span class="rhythm-last {last ? (last.result === 'clean' ? 'good' : 'bad') : ''}" id="rhythmLast" aria-live="polite"
      >{#if last}{#if last.result === 'clean'}<Check />{/if}{chordOf(last.chordId).name}: {barText(last)}{/if}</span
    >
    <RhythmKey id="rhythmLegend" />
  </div>
  <div class="rhythm-play" id="rhythmPlay" hidden={done}>
    <div class="rhythm-chords">
      <div class="rhythm-now">
        <span class="rhythm-name" id="rhythmName">{chord.name}</span>
        <div class="rhythm-diagram" id="rhythmDiagram" aria-hidden="true">{@html chordDiagramSVG(chord, { labels: false })}</div>
      </div>
      <span class="rhythm-next" id="rhythmNext">{next ? `then ${next.name}` : ''}</span>
    </div>
    <ol class="lane" class:sixteenths={pattern.slots.length === SIXTEENTHS} id="rhythmLane" aria-label="Strumming pattern, one bar">
      {#each labels as label, i (i)}
        <li class={slotClass(i)} aria-label={slotLabel(label, pattern.slots[i])}>
          <span class="arrow"><Icon name={slotIcon(pattern.slots[i])} /></span><span class="count">{label.count}</span>
        </li>
      {/each}
    </ol>
  </div>
  <div class="results rhythm-results" id="rhythmResults" hidden={!done}>
    {#if done && rhythm.result}<RhythmResults result={rhythm.result} />{/if}
  </div>
  <p class="status" id="rhythmStatus" aria-live="polite"><IconText text={rhythm.status} /></p>
  <StartButton
    running={rhythm.running}
    countdown={rhythm.countdown}
    label={rhythm.running ? 'Stop' : done ? 'Again' : 'Start'}
    labelId="rhythmStartLabel"
    id="rhythmStart"
    onclick={() => rhythm.toggle()}
  />
  <ProgressBar value={rhythm.progress} id="rhythmProgress" />
</Card>
