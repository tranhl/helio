<!--
  The legend for a timed exercise's notes: how to read them (on the neck, the spider walk, by
  string or, across strings, by group of four; or as a strip), what each colour says about how a
  note went, and what makes a run clean; the children add to it.
-->
<script lang="ts">
  import { CLEAN_RULE, TIMING } from './run-key.ts';
  import Legend from '../common/Legend.svelte';
  import type { Snippet } from 'svelte';
  import type { LegendGroup } from '../common/legend.types.ts';

  interface Props {
    id: string;
    /** On the neck (the spider walk), or as a strip. */
    neck: boolean;
    /** The walk on the neck crosses strings in each group of four. */
    across?: boolean;
    children?: Snippet;
  }

  let { id, neck, across = false, children }: Props = $props();

  const groups: LegendGroup[] = $derived([
    {
      label: 'Notes',
      items: neck
        ? [
            { swatch: '', digit: '1', text: across ? 'Order in its group of four' : 'Order on its string' },
            { swatch: 'now', digit: '1', text: 'Play now' },
            { swatch: 'hand', text: 'Under your fingers' },
            { swatch: 'far', digit: '1', text: across ? 'Other groups' : 'Other strings' },
          ]
        : [{ swatch: 'strip', digit: '5', text: 'Fret' }],
    },
    TIMING,
  ]);
</script>

<Legend {id} {groups}>
  {CLEAN_RULE}
  {@render children?.()}
</Legend>
