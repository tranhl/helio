<!--
  A tool's Start/Stop button (.start, see buttons.css): play and Start, or stop and Stop once
  running, when it steps back so what's being played stays the focus. While a run counts in, the
  count stands for the icon (StartIcon). The Space key's cap beside the words says Space does the
  same, where it does.
-->
<script lang="ts">
  import Button from '../button/Button.svelte';
  import StartIcon from './start-icon/StartIcon.svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { Countdown } from '../../common/countdown.types.ts';

  interface Props extends Omit<HTMLButtonAttributes, 'children'> {
    running: boolean;
    /** The count-in under way, or null. */
    countdown?: Countdown | null;
    /** What it says, where not Start, or Stop while running. */
    label?: string;
    labelId?: string;
    spaceKey?: boolean;
  }

  let { running, countdown = null, label, labelId, spaceKey = true, class: className, ...attrs }: Props = $props();
  const words = $derived(label ?? (running ? 'Stop' : 'Start'));
</script>

<Button variant="primary" class={['start', { running }, className]} {...attrs}>
  <StartIcon {countdown} />
  <span id={labelId}>{words}</span>
  {#if spaceKey}<kbd aria-hidden="true">Space</kbd>{/if}
</Button>
