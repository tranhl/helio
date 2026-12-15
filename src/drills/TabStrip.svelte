<!--
  The spider walk as guitar tab, the Drills stage's strip under the neck: six lines, the high e on
  top, a fret number a note, in the order played; a rule between groups of four, and a stronger one
  where a time across the strings ends and the next begins, its name over it. A yellow line stands
  still left of the middle, so more of what's coming shows than of what's gone, and the strip moves
  under it, the note `at` on the line. The group being played and the next are in the text's
  colour, the rest quieter; a note heard takes its grade's colour.

  Through a run or a preview the strip is moved by its transform, a note at a time (a step, with
  reduced motion asked for), so nothing is laid out again as the run goes on. With neither under
  way (`onlook` given) it scrolls by hand: a finger, a trackpad, or a mouse dragging it; the keys
  move it through its map (WalkMap), which is a slider. It says which note is on the line as it
  goes, and settles with one there. A note brought to the line from outside, by the map, is
  scrolled to.

  Once a run is over (`over`), the line goes: the note picked, where the strip stopped (see
  stopAt) or where the player has brought it since, is in the middle, ringed in the text's colour
  and keeping its grade's.

  The time across at the line keeps its name at the strip's left once its own has scrolled off,
  as long as the next one's is clear of it.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { STRING_LABELS, STRING_NAMES } from '../learn/scale/scale.ts';
  import PassName from './PassName.svelte';
  import type { NoteGrade } from '../today/timing.types.ts';
  import type { SpiderRun, WalkPass } from '../today/today.types.ts';

  interface Props {
    run: SpiderRun;
    /** Each note's grade, by its place in the run; none for a note not graded yet. */
    grades: readonly (NoteGrade | '')[];
    /** The note on the line. */
    at: number;
    /** The run is over: no line, the note `at` in the middle. */
    over: boolean;
    /** Told of each note the player brings to the line, with no run or preview under way; null while one moves the strip. */
    onlook: ((note: number) => void) | null;
    id: string;
  }

  let { run, grades, at, over, onlook, id }: Props = $props();

  const STRINGS = [5, 4, 3, 2, 1, 0];
  const free = $derived(onlook !== null);
  const note = $derived(run.notes[at]);
  const pass = $derived(run.passes[note.pass]);
  const first = (p: WalkPass) => p.groups[0].notes[0].i;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  let view: HTMLDivElement;
  let width = $state(0);
  let heldWidth = $state(0);

  /** px: from a note to the next, and from the view's left to the line (the middle, once the run is over); read from the strip's CSS (--step, --line) whenever its width changes. */
  const measure = $derived.by(() => {
    if (!width) return { step: 0, line: 0 };
    const style = getComputedStyle(view);
    return { step: parseFloat(style.getPropertyValue('--step')), line: width * (over ? 0.5 : parseFloat(style.getPropertyValue('--line'))) };
  });

  /** Whether the time across at the line keeps its name at the left: its own name gone off the strip, the next's clear of where it's kept. */
  const held = $derived.by(() => {
    const { step, line } = measure;
    const next = run.passes[pass.i + 1];
    const start = (p: WalkPass) => line + (first(p) - 0.5 - at) * step; // where its rule is, in the view
    return step > 0 && start(pass) < 0 && (!next || start(next) > heldWidth + 16);
  });

  // Through a run or a preview the track moves by its transform, the view not scrolled. Between them the view is scrolled
  // to the note at the line: at once when that begins, smoothly after, unless the player's own scrolling put it there.
  // What a smooth scroll of ours passes on its way isn't the player's: it's told once it ends (seeking).
  let wasFree = false;
  let reported = -1; // the note the player's scrolling last brought to the line
  let seeking = false;
  $effect(() => {
    const [target, isFree, { step }] = [at, free, measure];
    untrack(() => {
      if (!isFree) {
        view.scrollLeft = 0;
        reported = -1;
        seeking = false;
      } else if (step && target !== reported && Math.round(view.scrollLeft / step) !== target) {
        seeking = wasFree && !reduced();
        view.scrollTo({ left: target * step, behavior: seeking ? 'smooth' : 'instant' });
      }
      wasFree = isFree;
    });
  });

  /** Tells of the note the player's scrolling has brought to the line. */
  function report() {
    if (!onlook || !measure.step) return;
    reported = Math.max(0, Math.min(run.notes.length - 1, Math.round(view.scrollLeft / measure.step)));
    if (reported !== at) onlook(reported);
  }

  function onscroll() {
    if (!seeking) report();
  }

  /** Once a scroll stops, the note nearest the line comes to rest on it. */
  function onscrollend() {
    seeking = false;
    report();
    settle();
  }

  function settle() {
    const { step } = measure;
    if (!free || drag || !step) return;
    const left = Math.round(view.scrollLeft / step) * step;
    if (Math.abs(left - view.scrollLeft) > 0.5) view.scrollTo({ left, behavior: reduced() ? 'instant' : 'smooth' });
  }

  // A mouse drags it; a finger and a trackpad scroll it as any view.
  let drag: { x: number; left: number } | null = null;
  function onpointerdown(event: PointerEvent) {
    if (!free || event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = { x: event.clientX, left: view.scrollLeft };
    view.setPointerCapture(event.pointerId);
  }

  function onpointermove(event: PointerEvent) {
    if (drag) view.scrollLeft = drag.left - (event.clientX - drag.x);
  }

  function onpointerup() {
    if (!drag) return;
    drag = null;
    settle();
  }
</script>

<div class="tab" class:free class:over {id} style:--notes={run.notes.length}>
  <span class="tab-names" aria-hidden="true">{#each STRINGS as string (string)}<span>{STRING_NAMES[string]}</span>{/each}</span>
  {#each STRINGS as string, row (string)}<i class="tab-string" style:--y={row}></i>{/each}
  <i class="tab-line" aria-hidden="true"></i>
  <div
    class="tab-view"
    role="img"
    aria-label="The walk as tab: note {at + 1} of {run.notes.length} on the line, the {STRING_LABELS[note.string]} string, fret {note.fret}"
    bind:this={view}
    bind:clientWidth={width}
    {onscroll}
    {onscrollend}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    onpointercancel={onpointerup}
  >
    <div class="tab-track" class:moving={!free} style:transform={free ? null : `translateX(calc(${-at} * var(--step)))`}>
      <div class="tab-notes">
        {#each run.passes as each (each.i)}
          {#if each.i}<i class="tab-turn" style:--x={first(each)}></i>{/if}
          <span class="tab-pass" class:gone={held && each === pass} style:--x={first(each)}><PassName pass={each} /></span>
          {#each each.groups.slice(1) as group (group.i)}<i class="tab-rule" style:--x={group.notes[0].i}></i>{/each}
        {/each}
        {#each run.notes as { i, string, fret, group } (i)}
          <span
            class={['tab-note', grades[i], (group < note.group || group > note.group + 1) && 'far']}
            class:now={i === at && !over}
            class:sel={i === at && over}
            style:--x={i}
            style:--y={5 - string}
            title="{STRING_LABELS[string]} string, fret {fret}">{fret}</span
          >
        {/each}
      </div>
    </div>
  </div>
  <span class="tab-pass tab-held" class:shown={held} aria-hidden="true" bind:clientWidth={heldWidth}><PassName {pass} /></span>
</div>
