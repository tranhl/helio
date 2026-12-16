<!--
  A pass of a run in words (see RunPass): its way and the frets the hand covers, the spider walk's
  time across the strings, "Down, frets 5 to 8", or a scale's way up or down, "Up, frets 2 to 5",
  the frets in the text's colour. Given `on`, the rest of one begun on the line before: "Frets 5
  to 8, on".
-->
<script lang="ts">
  import type { RunPass, Way } from '../../today/today.types.ts';

  interface Props {
    pass: RunPass;
    on?: boolean;
  }

  let { pass, on = false }: Props = $props();

  const WAYS: Record<Way, string> = { down: 'Down', back: 'Back', up: 'Up' };
</script>

{#if on}Frets <b>{pass.from}</b> to <b>{pass.to}</b>, on{:else}{WAYS[pass.way]}, frets <b>{pass.from}</b> to <b>{pass.to}</b>{/if}
