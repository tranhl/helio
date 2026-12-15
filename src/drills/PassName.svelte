<!--
  A time across the strings of the spider walk, in words: its way and the hand's frets, "Down,
  frets 5 to 8", the frets in the text's colour. Given `on`, the rest of one begun on the line
  before: "Frets 5 to 8, on".
-->
<script lang="ts">
  import type { WalkPass } from '../today/today.types.ts';

  interface Props {
    pass: WalkPass;
    on?: boolean;
  }

  let { pass, on = false }: Props = $props();
</script>

{#if on}Frets <b>{pass.fret}</b> to <b>{pass.fret + 3}</b>, on{:else}{pass.way === 'down' ? 'Down' : 'Back'}, frets <b>{pass.fret}</b> to <b>{pass.fret + 3}</b>{/if}
