<!--
  The legend for a timed exercise's notes: how to read them (the stage in Drills, the spider walk's
  or a scale's: its neck, each note numbered, its tab strip and its map; or a strip), what each
  colour says about how a note went, and what makes a run clean; the children add to it.
-->
<script lang="ts">
  import { CLEAN_RULE, TIMING } from './run-key.ts';
  import Legend from '../../ui/legend/Legend.svelte';
  import type { Snippet } from 'svelte';
  import type { LegendGroup } from '../../ui/legend/legend.types.ts';

  interface Props {
    id: string;
    /** What's on the stage, its neck, tab and map: the spider walk's or a scale's. None, a strip. */
    neck?: 'walk' | 'scale';
    children?: Snippet;
  }

  let { id, neck, children }: Props = $props();

  /**
   * The stage's neck holds the whole run, each note numbered (the walk's by its order in its
   * group, a scale's by its place in the scale), the one to play outlined, the places being played
   * shaded, groups other than that one and the next quieter; once a run is over, a tick or a count
   * at each place. Under it the tab, a fret number a note, moves under a line that stands still,
   * the note to play in a box on it; under that, a mark a group.
   */
  const STAGE: Record<NonNullable<Props['neck']>, LegendGroup[]> = {
    walk: [
      {
        label: 'Neck',
        items: [
          { swatch: '', digit: '1', text: 'Order in its group of four' },
          { swatch: 'now', digit: '1', text: 'Play now' },
          { swatch: 'hand', text: 'Under your fingers' },
          { swatch: 'far', digit: '1', text: 'Other groups' },
          { swatch: 'ok', icon: 'check', text: 'Once a run is over: every note there right and in time' },
          { swatch: 'far late', digit: '2', text: "Or how many weren't, coloured as the worst" },
        ],
      },
      {
        label: 'Tab',
        items: [
          { swatch: 'tab-fret', digit: '5', text: 'Fret, on its string' },
          { swatch: 'tab-box', digit: '5', text: 'The note to play, in the box on the line' },
        ],
      },
      {
        label: 'Map',
        items: [
          { swatch: 'map-mark', text: 'A group of four, coloured once played' },
          { swatch: 'map-mark now', text: 'The group on the line' },
        ],
      },
    ],
    scale: [
      {
        label: 'Neck',
        items: [
          { swatch: '', digit: '1', text: 'Its number in the scale' },
          { swatch: 'now', digit: '1', text: 'Play now' },
          { swatch: 'hand', text: 'Being played' },
          { swatch: 'far', digit: '1', text: 'The rest of the box' },
          { swatch: 'ok', icon: 'check', text: 'Once a run is over: every note there right and in time' },
          { swatch: 'far late', digit: '2', text: "Or how many weren't, coloured as the worst" },
        ],
      },
      {
        label: 'Tab',
        items: [
          { swatch: 'tab-fret', digit: '5', text: 'Fret, on its string' },
          { swatch: 'tab-box', digit: '5', text: 'The note to play, in the box on the line' },
        ],
      },
      {
        label: 'Map',
        items: [
          { swatch: 'map-mark', text: 'A group, as the pattern plays them, coloured once played' },
          { swatch: 'map-mark now', text: 'The group on the line' },
        ],
      },
    ],
  };

  const groups: LegendGroup[] = $derived([...(neck ? STAGE[neck] : [{ label: 'Notes', items: [{ swatch: 'strip', digit: '5', text: 'Fret' }] }]), TIMING]);
</script>

<Legend {id} {groups}>
  {CLEAN_RULE}
  {@render children?.()}
</Legend>
