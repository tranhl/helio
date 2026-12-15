<!--
  The Chords view's stage: the chord to play (with the next one waiting), the clock, what the
  microphone hears, and Start. Between runs it shows what Start will do, or how the last run went.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { mic } from '../../common/audio/mic.svelte.ts';
  import { runChordIds, settings } from '../../settings/settings.svelte.ts';
  import { trainer } from '../trainer.svelte.ts';
  import Carousel from './Carousel.svelte';
  import StartIcon from '../../ui/StartIcon.svelte';
  import LiveReadout from './LiveReadout.svelte';
  import ReadyPanel from './ReadyPanel.svelte';
  import ResultsPanel from './ResultsPanel.svelte';
  import Icon from '../../ui/Icon.svelte';
  import IconText from '../../ui/IconText.svelte';
  import { VERDICT_MARK, verdictLine } from './verdict.ts';
  import { showWhole } from '../../common/in-view.ts';
  import Button from '../../ui/Button.svelte';
  import Card from '../../ui/Card.svelte';

  const idle = $derived(!trainer.running);
  const progress = $derived(trainer.progress.value);

  let stage = $state<HTMLElement>(); // bound by Card
  $effect(() => {
    if (trainer.running) untrack(() => stage && showWhole(stage));
  });
</script>

<Card
  hero
  class={['stage', { idle, results: idle && trainer.lastResult, counting: trainer.phase === 'countin', practice: settings.mode === 'practice', 'no-chart': !settings.showChart }]}
  id="stage"
  aria-label="Practice"
  bind:element={stage}
>
  <div class="stage-top">
    <div class="stage-left">
      <span class="timer" id="timer" aria-hidden="true">{trainer.timer}</span>
      <span class="run-count" id="runCount">{trainer.runCount}</span>
    </div>
    <div class="last-verdict {trainer.lastVerdict?.result ?? ''}" id="lastVerdict" aria-live="polite">
      {#if trainer.lastVerdict}{@const mark = VERDICT_MARK[trainer.lastVerdict.result]}{@const { words, time } = verdictLine(trainer.lastVerdict)}{#if mark}<Icon
            name={mark}
          />{/if}<span>{words}</span>{#if time}{' '}<span class="note">{time}</span>{/if}{/if}
    </div>
  </div>
  <p class="status" id="status"><IconText text={trainer.status} /></p>
  <!-- Between runs: what Start will do, or how the last run went. -->
  <div class="stage-panel" id="stagePanel" hidden={!idle}>
    {#if idle}
      {#if trainer.lastResult}
        <ResultsPanel report={trainer.lastResult} />
      {:else}
        <ReadyPanel />
      {/if}
    {/if}
  </div>
  <!-- The chord to play, with the next one waiting faded to its right. -->
  <Carousel />
  <p class="sr-only" id="chordAnnounce" aria-live="polite">{trainer.announce}</p>
  <div class="stage-bottom">
    <LiveReadout />
    <div class="stage-actions">
      <Button
        variant="primary"
        class={['start', { running: trainer.running }]}
        id="startBtn"
        disabled={runChordIds().length === 0 && trainer.phase === 'idle'}
        onclick={() => trainer.toggle()}
      >
        <StartIcon countdown={trainer.countdown} />
        <span id="startLabel">{trainer.running ? 'Stop' : 'Start'}</span>
        <kbd aria-hidden="true">Space</kbd>
      </Button>
      <Button
        class="skip"
        id="skipBtn"
        hidden={!(trainer.phase === 'playing' && settings.mode === 'practice')}
        onclick={() => trainer.skip()}>Skip <kbd aria-hidden="true"><Icon name="arrow-right" /></kbd></Button
      >
    </div>
  </div>
  <div class="progress" aria-hidden="true">
    <div
      class="progress-fill"
      class:low={trainer.progress.low}
      id="progress"
      style:transform={progress == null ? undefined : `scaleX(${progress.toFixed(4)})`}
    ></div>
  </div>
</Card>
