<!--
  The legend for a timed exercise's notes: how to read them (on the neck, the spider walk, by
  string or, across strings, by group of four; or as a strip), what each colour says about how a
  note went, and what makes a run clean; the children add to it.
-->
<script lang="ts">
  import { CLEAN_SHARE } from './plan.ts';
  import { CLOSE, TIGHT } from '../rhythm/rhythm.ts';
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
  const ms = (seconds: number) => Math.round(seconds * 1000);

  const groups: LegendGroup[] = $derived([
    {
      label: 'Notes',
      items: neck
        ? [
            { swatch: '', digit: '1', text: across ? 'Order in its group of four' : 'Order on its string' },
            { swatch: 'now', digit: '1', text: 'Play now' },
            { swatch: 'hand', text: across ? "Strings you're on" : "String you're on" },
            { swatch: 'far', digit: '1', text: across ? 'Other groups' : 'Other strings' },
          ]
        : [{ swatch: 'strip', digit: '5', text: 'Fret' }],
    },
    {
      label: 'Timing',
      items: [
        { swatch: 'tight', text: `Within ${ms(TIGHT)} ms` },
        { swatch: 'close', text: `Within ${ms(CLOSE)} ms` },
        { swatch: 'late', text: 'Early or late' },
        { swatch: 'wrong', text: 'Wrong note' },
        { swatch: 'missed', text: 'Not heard' },
      ],
    },
  ]);
</script>

<Legend {id} {groups}>
  A run is clean with {Math.round(CLEAN_SHARE * 100)}% of its notes right and within {ms(CLOSE)} ms.
  {@render children?.()}
</Legend>
