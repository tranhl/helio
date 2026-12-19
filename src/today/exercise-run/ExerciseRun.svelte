<!--
  The scale under way, played in Today: its tempo on the ladder, the legend, Start, the notes
  graded as they're played on a strip, the note to play now, how the last run went, and the bar
  along the block's foot.
-->
<script lang="ts">
  import { ladder } from '../ladder.svelte.ts';
  import { today } from '../today.svelte.ts';
  import { notesName } from '../plan.ts';
  import NoteStrip from './note-strip/NoteStrip.svelte';
  import RunKey from '../run-key/RunKey.svelte';
  import RunSay from '../run-say/RunSay.svelte';
  import StartButton from '../../ui/start-button/StartButton.svelte';
  import ProgressBar from '../../ui/progress-bar/ProgressBar.svelte';
  import type { Block } from '../today.types.ts';
  import type { TimingPlan } from '../timing.types.ts';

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
    <span class="field-label facts" id="todayTempo"><span><b>{rung.bpm}</b> bpm</span> <span><b>{notesName(block.notes)}</b></span> <span><b>{run.notes.length}</b> notes</span></span>
    <span class="spacer"></span>
    <RunKey id="todayLegend">
      The block is done once its {block.minutes} minutes are up and the run under way ends, or when you say.
    </RunKey>
    <StartButton running={runner.running} countdown={runner.countdown} spaceKey={false} id="todayStart" onclick={() => today.toggle()} />
  </div>
  <NoteStrip {runner} plan={run} id="todayStrip" />
  <RunSay {runner} verdict={today.verdict} notes={block.notes} id="todaySay" />
  <ProgressBar value={runner.progress} />
</div>
