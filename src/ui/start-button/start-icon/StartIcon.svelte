<!--
  The icon on a tool's Start/Stop button (a .start button): play, or stop once running; while a
  run counts in, the number still to come in its place, ticking down. The bar along the foot of
  the tool's card drains with it.
-->
<script lang="ts">
  import type { Countdown } from '../../../common/countdown.types.ts';

  interface Props {
    /** The count-in under way, or null. */
    countdown: Countdown | null;
  }

  let { countdown }: Props = $props();
</script>

{#if countdown}
  {#key countdown.count}<span class="countdown-count" aria-hidden="true">{countdown.count}</span>{/key}
{:else}
  <svg class="icon-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" /></svg>
  <svg class="icon-stop" viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5" /></svg>
{/if}
