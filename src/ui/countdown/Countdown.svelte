<!--
  A countdown, drawn the same in every tool: the number still to come, ticking down, what it
  counts down to beside it, and a bar across its foot draining to nothing as the time runs out.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Countdown } from '../../common/countdown.types.ts';

  interface Props {
    countdown: Countdown;
    /** What it counts down to, read out with the number. */
    label: string;
    id?: string;
    class?: string;
    /** Beside the number: what it counts down to, and any buttons. */
    children?: Snippet;
  }

  let { countdown, label, id, class: extra = '', children }: Props = $props();
</script>

<span class="countdown {extra}" {id} role="timer" aria-label="{label}: {countdown.count}">
  {#key countdown.count}<span class="countdown-count" aria-hidden="true">{countdown.count}</span>{/key}
  {@render children?.()}
  <span class="countdown-drain" aria-hidden="true" style:transform="scaleX({countdown.left.toFixed(4)})"></span>
</span>
