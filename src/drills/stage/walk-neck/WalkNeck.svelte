<!--
  A timed exercise on the neck, the spider walk or a scale box, as the player looks down at it
  (high e on top, as ScaleNeck draws it): each note a square at its string and fret, saying what
  its neck note says (see neckNotes: the spider walk's numbered by when it's played in its group
  of four, so on one string the squares read the finger order picked, 1 3 2 4 reads 1 3 2 4
  across the frets; a scale's by its place in the scale), outlined when it's the one to play, and
  coloured by how it went once heard. Only the notes in view stand out, the group being played
  and the next (see inView); the rest are quieter until the run is over. The places of the group
  being played are shaded, each note's string at its fret, which tells it from the next: on one
  string a bar from the index finger's fret to the pinky's, across strings a square a note (on
  the diagonal, a staircase). A place the run plays more than once piles its notes up, the one
  due there in front (see stackDepths): the next one waits behind, up and to the right, and slides
  into place as it comes up; the one played drops behind, down and to the left.

  Given `fingers` (a scale's box's, or the walk's four from where the hand is), it names the
  finger for each fret under the neck, as the box lessons' neck does (NeckFingers).

  Given `preview`, a note's place in the plan, the neck shows the run as it stands when that note
  is the one to play, whatever the runner holds, and grades nothing: a preview steps through it.

  Given `shown` (the Drills stage, a run played several times through), it draws those notes
  alone, piled among themselves: a time through, and the group after it across the join. The rest
  of the run is still followed, shaded and counted.

  Given `tally` (the Drills stage, whose run its tab strip holds), once the run is over
  the neck counts each place the run played in place of its notes (see tallyPlaces): a tick where
  every note there was right and in time, else how many weren't, tinted as the worst of them.

  It draws every fret the run plays and one either side. Wider than its room (a walk up the neck,
  on a phone), it scrolls sideways, the page never, the strings' names staying at its left; and it
  follows the hand by itself, through a run and a preview, keeping the frets of the notes in view
  in sight, a fret either side where there's room.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { followTo } from '../../../common/in-view.ts';
  import { gradeNote } from '../../../today/timing.ts';
  import { INLAYS, STRING_LABELS, STRING_NAMES } from '../../../learn/scale/scale.ts';
  import { inView, stackDepths, tallyPlaces } from '../../../today/exercises.ts';
  import Icon from '../../../ui/icon/Icon.svelte';
  import NeckFingers from '../../../learn/scale-neck/neck-fingers/NeckFingers.svelte';
  import type { NeckNote, NoteSpan, PlaceTally } from '../../../today/today.types.ts';
  import type { NoteRunner } from '../../../today/runner.svelte.ts';
  import type { TimingPlan } from '../../../today/timing.types.ts';

  interface Props {
    runner: NoteRunner;
    plan: TimingPlan;
    /** Each note of the plan as the neck shows it: its group, its square's text and its title. */
    neckNotes: NeckNote[];
    /** What's on the neck, for a screen reader: "The spider walk". */
    name: string;
    /** What each square's number says, for a screen reader: "by when it's played in its group of four". */
    numbered: string;
    /** The finger that plays each fret, named under the neck: a scale's box's (see fingersOf), or the walk's four. None, no names. */
    fingers?: Record<number, string> | null;
    /** The note a preview is on, shown as the one to play; null with no preview. */
    preview?: number | null;
    /** Once the run is over, each place it played is counted in place of its notes. */
    tally?: boolean;
    /** The notes drawn, by their places in the plan; every note unless given. */
    shown?: NoteSpan;
    id: string;
  }

  let { runner, plan, neckNotes, name, numbered, fingers = null, preview = null, tally = false, shown, id }: Props = $props();

  const STRINGS = [5, 4, 3, 2, 1, 0];
  const PILE = 2; // notes shown behind the front one, either way; more sit under the last

  // A preview stands in for the run: its note is the one to play, and no result shows.
  const results = $derived(preview === null ? runner.results : []);
  const now = $derived(preview ?? runner.now);
  const running = $derived(preview === null && runner.running);
  const notes = $derived(results.length ? results : plan.notes.map((note) => ({ note, heard: null })));
  /** The note to play, for the pile: −1 before a run and while it's counted in, Infinity once it's over. */
  const upto = $derived(now >= 0 ? now : results.length && !running ? Infinity : -1);
  const groups = $derived(neckNotes.map((note) => note.group));
  const span = $derived(shown ?? { from: 0, to: plan.notes.length });
  /** Each drawn note's depth in its pile, by its place in the span: piled among the notes drawn alone. */
  const depths = $derived(stackDepths(plan.notes.slice(span.from, span.to), upto < 0 || upto === Infinity ? upto : upto - span.from, groups.slice(span.from, span.to)));
  const lo = $derived(Math.min(...plan.notes.map((n) => n.fret)));
  const hi = $derived(Math.max(...plan.notes.map((n) => n.fret)));
  const frets = $derived(Array.from({ length: hi - lo + 3 }, (_, i) => lo - 1 + i));
  /** The notes drawn at each place, by 'string:fret'. */
  const at = $derived.by(() => {
    const map = new Map<string, number[]>();
    for (let i = span.from; i < span.to; i++) {
      const n = plan.notes[i];
      map.set(`${n.string}:${n.fret}`, [...(map.get(`${n.string}:${n.fret}`) ?? []), i]);
    }
    return map;
  });
  /** The places of the group being played (the first, before a run), by 'string:fret', shaded; none once it's over. */
  const hand = $derived.by(() => {
    if (upto === Infinity) return new Set<string>();
    const group = groups[Math.max(0, upto)];
    return new Set(plan.notes.filter((_, i) => groups[i] === group).map((note) => `${note.string}:${note.fret}`));
  });

  /** With `tally`, once the run is over: how it went at each place it played, by 'string:fret'; otherwise null. */
  const tallies = $derived(tally && upto === Infinity ? tallyPlaces(plan.notes, notes.map(gradeNote)) : null);

  /** A place's count, for its title: "played twice, 1 not right and in time". */
  const said = ({ played, off }: PlaceTally) =>
    `played ${played === 1 ? 'once' : played === 2 ? 'twice' : `${played} times`}, ${off ? `${off} not right and in time` : played === 1 ? 'right and in time' : 'each right and in time'}`;

  /** The frets of the notes in view (see inView): the group being played and the next, or the first two before a run; none once it's over. */
  const inSight = $derived.by(() => {
    if (upto === Infinity) return null;
    const shown = plan.notes.filter((_, i) => inView(i, upto, groups)).map((note) => note.fret);
    return shown.length ? { from: Math.min(...shown), to: Math.max(...shown) } : null;
  });

  let wrap: HTMLDivElement;
  $effect(() => {
    const span = inSight;
    if (span) untrack(() => follow(span.from, span.to));
  });

  /** Scrolls the neck, where it's wider than its room, to keep frets `from` to `to` in sight past the strings' names, a fret either side where there's room. */
  function follow(from: number, to: number) {
    if (wrap.scrollWidth <= wrap.clientWidth) return;
    const numbers = wrap.querySelectorAll<HTMLElement>('.neck-no'); // a fret's number over each column, lowest first
    const [first, last] = [numbers[from - frets[0]], numbers[to - frets[0]]];
    if (!first || !last) return;
    const names = wrap.querySelector<HTMLElement>('.neck-corner')!.offsetWidth; // the column of the strings' names, stuck at the left
    const view = wrap.getBoundingClientRect().left - wrap.scrollLeft + names;
    const at = (column: HTMLElement) => column.getBoundingClientRect().left - view;
    const left = followTo(wrap.scrollLeft, wrap.clientWidth - names, at(first), at(last) + last.offsetWidth, first.offsetWidth);
    if (left !== null) wrap.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  /** How a note went: graded once heard, or once the clock is well past it (or the run over). */
  const grade = (i: number) => {
    const result = notes[i];
    return result.heard || (results.length && (!running || i < now - 1)) ? gradeNote(result) : '';
  };
</script>

<div class="neck-wrap" bind:this={wrap}>
  <div
    class={['neck', 'walk-neck', { fingered: fingers }]}
    {id}
    data-downbeat={runner.downbeat ?? ''}
    role="img"
    aria-label={tallies
      ? `${name} on the neck, frets ${lo} to ${hi}, each place the run played ticked where every note there was right and in time, or saying how many weren't`
      : `${name} on the neck, frets ${lo} to ${hi}, each note numbered ${numbered}, the places of the group being played shaded${fingers ? ', the finger that plays each fret named under it' : ''}`}
    style:--frets={frets.length}
  >
    <span class="neck-corner" style:grid-row={1}></span>
    {#each frets as fret (fret)}<span class="neck-no" class:inlay={INLAYS.includes(fret)} style:grid-row={1}>{fret}</span>{/each}
    {#each STRINGS as string, row (string)}
      <span class="neck-name" style:grid-row={2 + row}>{STRING_NAMES[string]}</span>
      {#each frets as fret, column (column)}
        <span class="neck-cell" class:nut={fret === 0} class:hand={hand.has(`${string}:${fret}`)} style:grid-row={2 + row}>
          {#if tallies}
            {@const tally = tallies.get(`${string}:${fret}`)}
            {#if tally}
              <span class={['walk-dot', tally.off ? ['far', tally.worst] : 'ok']} title="{STRING_LABELS[string]} string, fret {fret}, {said(tally)}"
                >{#if tally.off}{tally.off}{:else}<Icon name="check" />{/if}</span
              >
            {/if}
          {:else}
            {#each at.get(`${string}:${fret}`) ?? [] as i (i)}
              {@const depth = Math.max(-PILE, Math.min(PILE, depths[i - span.from]))}
              <span
                class="walk-dot {grade(i)}"
                class:now={i === now}
                class:far={!inView(i, upto, groups)}
                class:behind={depth !== 0}
                style:--depth={depth}
                style:z-index={i === now ? PILE + 2 : PILE + 1 - Math.abs(depth)}
                title="{STRING_LABELS[string]} string, fret {fret}, {neckNotes[i].title}">{neckNotes[i].label}</span
              >
            {/each}
          {/if}
        </span>
      {/each}
    {/each}
    {#if fingers}<NeckFingers {frets} {fingers} row={8} />{/if}
  </div>
</div>
