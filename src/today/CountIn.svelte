<!--
  The count-in, drawn: a box for each click, 4 down to 1. The click sounding now is lit, those
  gone by are filled, those to come outlined; before Start, all four wait.
-->
<script lang="ts">
  import { COUNT_IN } from './timing.ts';

  interface Props {
    /** The clicks still to come, the one sounding now among them, or null (see countIn). */
    count: number | null;
  }

  let { count }: Props = $props();
  const beats = Array.from({ length: COUNT_IN }, (_, i) => COUNT_IN - i);
</script>

<span class="count-in" role="img" aria-label={count === null ? `${COUNT_IN} clicks count you in` : `Count-in: ${count}`}>
  {#each beats as beat (beat)}
    <span class="count-beat" class:lit={beat === count} class:gone={count !== null && beat > count}>{beat}</span>
  {/each}
</span>
