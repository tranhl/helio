<!--
  The legend for a timed exercise's notes: how to read them (on the neck, the spider walk, by
  string or, across strings or up the neck, by group of four, or a scale box, by its place in the
  scale; or as a strip), what each colour says about how a note went, and what makes a run clean;
  the children add to it.
-->
<script lang="ts">
  import { CLEAN_RULE, TIMING } from './run-key.ts';
  import Legend from '../common/Legend.svelte';
  import type { Snippet } from 'svelte';
  import type { LegendGroup, LegendItem } from '../common/legend.types.ts';

  interface Props {
    id: string;
    /** What's on the neck: the spider walk on one string in place, or by group of four (across strings, or up the neck), or a scale box. None, a strip. */
    neck?: 'string' | 'across' | 'scale';
    children?: Snippet;
  }

  let { id, neck, children }: Props = $props();

  /** The notes on the neck: each one's number, the one to play, the places being played (shaded) and the rest (quieter). */
  const NECK: Record<NonNullable<Props['neck']>, LegendItem[]> = {
    string: [
      { swatch: '', digit: '1', text: 'Order on its string' },
      { swatch: 'now', digit: '1', text: 'Play now' },
      { swatch: 'hand', text: 'Under your fingers' },
      { swatch: 'far', digit: '1', text: 'Other strings' },
    ],
    across: [
      { swatch: '', digit: '1', text: 'Order in its group of four' },
      { swatch: 'now', digit: '1', text: 'Play now' },
      { swatch: 'hand', text: 'Under your fingers' },
      { swatch: 'far', digit: '1', text: 'Other groups' },
    ],
    scale: [
      { swatch: '', digit: '1', text: 'Its number in the scale' },
      { swatch: 'now', digit: '1', text: 'Play now' },
      { swatch: 'hand', text: 'Being played' },
      { swatch: 'far', digit: '1', text: 'The rest of the box' },
    ],
  };

  const groups: LegendGroup[] = $derived([{ label: 'Notes', items: neck ? NECK[neck] : [{ swatch: 'strip', digit: '5', text: 'Fret' }] }, TIMING]);
</script>

<Legend {id} {groups}>
  {CLEAN_RULE}
  {@render children?.()}
</Legend>
