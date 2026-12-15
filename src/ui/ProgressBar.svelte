<!--
  The bar along the foot of a tool's card (see progress.css): how far the run, or its count-in, has
  gone, 0 to 1, or nothing yet. `low` stripes it red near a challenge's end. Only drawn: a screen
  reader hears the run from the card's own words.
-->
<script lang="ts">
  interface Props {
    value: number | null;
    low?: boolean;
    id?: string;
  }

  let { value, low = false, id }: Props = $props();
</script>

<div class="progress" aria-hidden="true">
  <div class={['progress-fill', { low }]} {id} style:transform={value == null ? undefined : `scaleX(${value.toFixed(4)})`}></div>
</div>
