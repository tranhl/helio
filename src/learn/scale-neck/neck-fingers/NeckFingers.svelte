<!--
  The finger that plays each fret of a box, named under a neck: a row of the neck's grid (see
  ScaleNeck and WalkNeck), a name under each fret's column. 'reach' is a fret outside the four the
  hand sits on, which the index finger or the pinky stretches to: drawn fainter.
-->
<script lang="ts">
  interface Props {
    /** The neck's frets, lowest first: a column each. */
    frets: number[];
    /** Each fret's finger (see fingersOf); a fret with none is left empty. */
    fingers: Record<number, string>;
    /** The row of the neck's grid it takes. */
    row: number;
  }

  let { frets, fingers, row }: Props = $props();
</script>

<span class="neck-corner neck-under" style:grid-row={row}></span>
{#each frets as fret (fret)}<span class="neck-finger" class:reach={fingers[fret] === 'reach'} style:grid-row={row}>{fingers[fret] ?? ''}</span>{/each}
