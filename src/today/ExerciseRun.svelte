<!--
  The scale under way, played in Today: its tempo on the ladder, the legend, Start, the notes
  graded as they're played on a strip, the note to play now, how the last run went, and the bar
  along the block's foot.
-->
<script lang="ts">
  import { ladder } from './ladder.svelte.ts';
  import { today } from './today.svelte.ts';
  import NoteStrip from './NoteStrip.svelte';
  import RunKey from './RunKey.svelte';
  import RunSay from './RunSay.svelte';
  import StartIcon from '../ui/StartIcon.svelte';
  import Button from '../ui/Button.svelte';
  import type { Block } from './today.types.ts';
  import type { TimingPlan } from './timing.types.ts';

  interface Props {
    block: Extract<Block, { kind: 'scale' }>;
    run: TimingPlan;
  }

  let { block, run }: Props = $props();
  const runner = today.runner;
  const rung = $derived(ladder.rung(block));
</script>

<div class="today-run">
  <div class="play-row">
    <span class="field-label facts" id="todayTempo"><span><b>{rung.bpm}</b> bpm</span> <span><b>Eighths</b></span> <span><b>{run.notes.length}</b> notes</span></span>
    <span class="spacer"></span>
    <RunKey id="todayLegend">
      The block is done once its {block.minutes} minutes are up and the run under way ends, or when you say.
    </RunKey>
    <Button variant="primary" class={['start', { running: runner.running }]} id="todayStart" onclick={() => today.toggle()}>
      <StartIcon countdown={runner.countdown} />
      <span>{runner.running ? 'Stop' : 'Start'}</span>
    </Button>
  </div>
  <NoteStrip {runner} plan={run} id="todayStrip" />
  <RunSay {runner} verdict={today.verdict} id="todaySay" />
  <div class="progress" aria-hidden="true">
    <div class="progress-fill" style:transform="scaleX({runner.progress.toFixed(4)})"></div>
  </div>
</div>
