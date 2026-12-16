<!--
  A run as guitar tab (see StageRun: the spider walk or a scale), the Drills stage's strip under
  the neck: six lines, the high e on top, a fret number a note, in the order played; a rule
  between groups, and a stronger one where a pass ends and the next begins (a time across the
  strings, a scale's way up or down), its name over it. A yellow line stands still left of the
  middle, so more of what's coming shows than of what's gone, and the strip moves under it, the
  note `at` on the line, in a box that stands on the line at its string: filled in the text's
  colour, ringed in yellow, over the notes and the line. The box is the mark of the note to play,
  not the note: it holds a copy of the notes in the dark ink, moving with the strip, so whatever
  part of a number is in the box reads dark on light, and the rest in the number's own colours
  (the text's till it's heard, its grade's after). A number wipes into the box as the strip
  steps and out as it leaves, and no number's look is ever switched; the line never shows
  through the box.

  Through a run or a preview the strip is moved by its transform, so nothing is laid out again as
  the run goes on, and it steps: it rests on each note, then slides to the next, starting and
  stopping gently, and the slide ends as that note comes up (as the player hears its click, see
  NoteRunner.place). The box moves to the next note's string with it, as long, in one piece. A
  slide is SLIDE_MS long at most, and SLIDE_SHARE of a note at most, so the strip rests on every
  note, a preview's too. With reduced motion asked for it steps at once as each note comes up.
  With neither under way (`onlook` given) it scrolls by hand: a finger, a trackpad, or a mouse
  dragging it; the keys move it through its map (WalkMap), which is a slider. The box's copy
  follows the scroll (on the view's scroll timeline, else from each scroll event). It says which
  note is on the line as it goes, the box going to its string, and settles with one there. A
  note brought to the line from outside, by the map, is scrolled to.

  Once a run is over (`over`), the line and the box go: the note picked, where the strip stopped
  (see stopAt) or where the player has brought it since, is in the middle, ringed in the text's
  colour and keeping its grade's.

  The pass at the line keeps its name at the strip's left once its own has scrolled off, as long
  as the next one's is clear of it.

  A run played several times through is the whole run on the strip: each time through after the
  first starts at a rule stronger than a pass's, its first pass named with it ("Repeat 2, down,
  frets 5 to 8").
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { STRING_LABELS, STRING_NAMES } from '../../../learn/scale/scale.ts';
  import PassName from '../../pass-name/PassName.svelte';
  import type { NoteGrade } from '../../../today/timing.types.ts';
  import type { RunPass, StageRun } from '../../../today/today.types.ts';

  interface Props {
    run: StageRun;
    /** What's on the stage, for a screen reader: "The walk". */
    name: string;
    /** Each note's grade, by its place in the run; none for a note not graded yet. */
    grades: readonly (NoteGrade | '')[];
    /** The note on the line. */
    at: number;
    /** Where a run or a preview is, in notes (see NoteRunner.place); `at` with neither under way. */
    place: number;
    /** ms from a note to the next, in the run or the preview under way. */
    slot: number;
    /** The run is over: no line, the note `at` in the middle. */
    over: boolean;
    /** Told of each note the player brings to the line, with no run or preview under way; null while one moves the strip. */
    onlook: ((note: number) => void) | null;
    id: string;
  }

  let { run, name, grades, at, place, slot, over, onlook, id }: Props = $props();

  const STRINGS = [5, 4, 3, 2, 1, 0];
  const SLIDE_MS = 240; // a slide from a note to the next takes this long at most
  const SLIDE_SHARE = 0.5; // and this share of a note at most, so the strip rests on every note
  const free = $derived(onlook !== null);
  const note = $derived(run.notes[at]);
  const pass = $derived(run.passes[note.pass]);
  const first = (p: RunPass) => p.groups[0].notes[0].i;
  /** Whether a pass starts a time through after the first. */
  const starts = (p: RunPass) => p.repeat > 0 && run.repeats[p.repeat].passes[0] === p;
  const still = new MediaQuery('prefers-reduced-motion: reduce');
  /** How long the slide to the next note takes, ending as that note comes up; none between runs or with reduced motion asked for. */
  const slide = $derived(!free && !still.current && slot > 0 ? Math.min(SLIDE_MS, SLIDE_SHARE * slot) : 0);
  /** The note the strip is on, or the next once the slide to it has begun. */
  const to = $derived(slide && place >= at + 1 - slide / slot ? Math.min(at + 1, run.notes.length - 1) : at);
  /** The slide's length, ms, the strip's and the box's: what's left of the note as it begins; none with no slides, a step at once. */
  const duration = $derived.by(() => {
    const target = to;
    return slide ? untrack(() => Math.max(0, Math.round((target - place) * slot))) : 0;
  });

  let view: HTMLDivElement;
  let width = $state(0);
  let heldWidth = $state(0);
  /** px the view is scrolled, between runs: where the box's copy is, in a browser with no scroll timelines. */
  let scrolled = $state(0);

  /** px: from a note to the next, and from the view's left to the line (the middle, once the run is over); read from the strip's CSS (--step, --line) whenever its width changes. */
  const measure = $derived.by(() => {
    if (!width) return { step: 0, line: 0 };
    const style = getComputedStyle(view);
    return { step: parseFloat(style.getPropertyValue('--step')), line: width * (over ? 0.5 : parseFloat(style.getPropertyValue('--line'))) };
  });

  /** Whether the pass at the line keeps its name at the left: its own name gone off the strip, the next's clear of where it's kept. */
  const held = $derived.by(() => {
    const { step, line } = measure;
    const next = run.passes[pass.i + 1];
    const start = (p: RunPass) => line + (first(p) - 0.5 - to) * step; // where its rule is, in the view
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
        seeking = wasFree && !still.current;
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
    scrolled = view.scrollLeft;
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
    if (Math.abs(left - view.scrollLeft) > 0.5) view.scrollTo({ left, behavior: still.current ? 'instant' : 'smooth' });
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
    aria-label="{name} as tab: note {at + 1} of {run.notes.length} on the line, the {STRING_LABELS[note.string]} string, fret {note.fret}"
    bind:this={view}
    bind:clientWidth={width}
    {onscroll}
    {onscrollend}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    onpointercancel={onpointerup}
  >
    <div
      class="tab-track"
      class:moving={!free}
      style:transform={free ? null : `translateX(calc(${-to} * var(--step)))`}
      style:transition-duration={free ? null : `${duration}ms`}
    >
      <div class="tab-notes">
        {#each run.passes as each (each.i)}
          {#if each.i}<i class="tab-turn" class:repeat={starts(each)} style:--x={first(each)}></i>{/if}
          <span class="tab-pass" class:gone={held && each === pass} style:--x={first(each)}><PassName pass={each} repeat={starts(each)} /></span>
          {#each each.groups.slice(1) as group (group.i)}<i class="tab-rule" style:--x={group.notes[0].i}></i>{/each}
        {/each}
        {#each run.notes as { i, string, fret } (i)}
          <span
            class={['tab-note', grades[i]]}
            class:sel={i === at && over}
            style:--x={i}
            style:--y={5 - string}
            title="{STRING_LABELS[string]} string, fret {fret}">{fret}</span
          >
        {/each}
      </div>
    </div>
  </div>
  <!-- The box: its rows held still as it moves from a string to another, and the copy of the notes moving as the strip does. -->
  <div class="tab-box" aria-hidden="true" style:--y={5 - run.notes[to].string} style:transition-duration="{duration}ms">
    <div class="tab-box-rows" style:transition-duration="{duration}ms">
      <div
        class="tab-box-notes"
        class:free
        style:transform={free ? `translateX(${-scrolled}px)` : `translateX(calc(${-to} * var(--step)))`}
        style:transition-duration="{free ? 0 : duration}ms"
      >
        {#each run.notes as { i, string, fret } (i)}<span style:--x={i} style:--y={5 - string}>{fret}</span>{/each}
      </div>
    </div>
  </div>
  <span class="tab-pass tab-held" class:shown={held} aria-hidden="true" bind:clientWidth={heldWidth}><PassName {pass} repeat={starts(pass)} /></span>
</div>
