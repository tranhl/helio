<!--
  A run's map, under its tab strip: a mark a group (the spider walk's groups of four, a scale's as
  its pattern groups it), a pass's marks together (a time across the strings, a scale's way up or
  down), a gap before the next, and under each pass the hand's lowest fret where it moves (the
  walk up the neck), else its way: down or back, up or down. A mark takes the colour of its
  group's worst note once every note of it is graded; the group at the strip's line stands out,
  and so does its pass's word.

  With no run or preview under way (`onpick` given) it's the way round the run, a slider a group a
  step: pressing a mark, or sliding along them, brings its group to the strip's line, and so do the
  arrow keys, Page Up and Page Down a pass at a time, Home and End.

  A run played several times through maps the time through at the line, under a row of them all
  (MapRepeats), the one at the line ringed: pressing a mark there, or sliding along them, brings
  its group to the line too. The keys go on across a join.
-->
<script lang="ts">
  import { groupGrade } from '../../drills.ts';
  import MapRepeats from './map-repeats/MapRepeats.svelte';
  import type { NoteGrade } from '../../../today/timing.types.ts';
  import type { StageRun } from '../../../today/today.types.ts';

  interface Props {
    run: StageRun;
    /** What its groups are, for a screen reader: "The walk's groups of four". */
    name: string;
    /** Each note's grade, by its place in the run; none for a note not graded yet. */
    grades: readonly (NoteGrade | '')[];
    /** The note at the strip's line. */
    at: number;
    /** Told of the group the player picks, with no run or preview under way; null while one moves the strip. */
    onpick: ((group: number) => void) | null;
    id: string;
  }

  let { run, name, grades, at, onpick, id }: Props = $props();

  const group = $derived(run.notes[at].group);
  const pass = $derived(run.passes[run.notes[at].pass]);
  /** Up the neck, the hand moves each time across: each pass is named by its fret, else by its way. */
  const moves = $derived(run.passes.some((each) => each.from !== run.passes[0].from));
  /** The times through, and the one at the line, whose passes are mapped. */
  const repeats = $derived(run.repeats.length);
  const repeat = $derived(run.repeats[pass.repeat]);

  let map: HTMLDivElement;
  /** The marks a press went down on and slides along: the map's, or those of the row of times through. */
  let sliding: '.map-mark' | '.map-sliver' | null = null;

  /** Picks the group whose mark is nearest `x`, px from the screen's left, of the marks slid along. */
  function pickAt(x: number) {
    const marks = [...map.querySelectorAll<HTMLElement>(sliding ?? '.map-mark')].map((mark) => ({ group: Number(mark.dataset.group), box: mark.getBoundingClientRect() }));
    const distance = ({ box }: { box: DOMRect }) => Math.abs(x - (box.left + box.width / 2));
    onpick?.(marks.reduce((best, mark) => (distance(mark) < distance(best) ? mark : best)).group);
  }

  function onpointerdown(event: PointerEvent) {
    if (!onpick) return;
    sliding = event.target instanceof Element && event.target.closest('.map-repeats') ? '.map-sliver' : '.map-mark';
    map.setPointerCapture(event.pointerId);
    pickAt(event.clientX);
  }

  function onpointermove(event: PointerEvent) {
    if (sliding) pickAt(event.clientX);
  }

  function onkeydown(event: KeyboardEvent) {
    if (!onpick) return;
    const start = pass.groups[0].i;
    const to: Record<string, number> = {
      ArrowLeft: group - 1,
      ArrowDown: group - 1,
      ArrowRight: group + 1,
      ArrowUp: group + 1,
      PageUp: run.passes[pass.i + 1]?.groups[0].i ?? run.groups.length - 1,
      PageDown: group > start ? start : (run.passes[pass.i - 1]?.groups[0].i ?? 0),
      Home: 0,
      End: run.groups.length - 1,
    };
    if (!(event.key in to)) return;
    event.preventDefault();
    onpick(Math.max(0, Math.min(run.groups.length - 1, to[event.key])));
  }
</script>

<div
  class="walk-map"
  class:free={onpick !== null}
  class:repeated={repeats > 1}
  {id}
  role="slider"
  tabindex={onpick ? 0 : -1}
  aria-label={name}
  aria-valuemin={1}
  aria-valuemax={run.groups.length}
  aria-valuenow={group + 1}
  aria-valuetext="group {group + 1} of {run.groups.length}, {repeats > 1 ? `repeat ${pass.repeat + 1} of ${repeats}, ` : ''}{pass.way}, frets {pass.from} to {pass.to}"
  aria-disabled={onpick === null}
  bind:this={map}
  {onpointerdown}
  {onpointermove}
  onpointerup={() => (sliding = null)}
  onpointercancel={() => (sliding = null)}
  {onkeydown}
>
  {#if repeats > 1}<MapRepeats {run} {grades} {group} />{/if}
  {#each repeat.passes as each (each.i)}
    <span class="map-pass" class:on={each === pass} style:flex-grow={each.groups.length}>
      <span class="map-marks">{#each each.groups as { i, notes } (i)}<i class={['map-mark', groupGrade(notes, grades)]} class:now={i === group} data-group={i}></i>{/each}</span>
      <span class="map-fret">{#if moves}<span class="map-word">{'fret '}</span>{each.from}{:else}{each.way}{/if}</span>
    </span>
  {/each}
</div>
