<!--
  The activity grid: a square for each day of the last year, a column a week, darker the
  more was finished that day (see log.ts), and the streak of days practised. Hovering a day, or
  tapping it, says what was done.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { dateOf, dayKey, gridOf, streakOf, totalsOf } from '../log/log.ts';
  import { practice } from '../log/log.svelte.ts';
  import type { Activity, Cell } from '../log/log.types.ts';

  const NAMES: Record<Activity, [string, string]> = {
    exercise: ['exercise run', 'exercise runs'],
    chords: ['Chords run', 'Chords runs'],
    rhythm: ['Rhythm run', 'Rhythm runs'],
    scale: ['box run in a lesson', 'box runs in lessons'],
    lesson: ['lesson finished', 'lessons finished'],
    plan: ["day's plan finished", "day's plan finished"],
  };
  const WEEKDAYS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];

  // The day changes at midnight: read it afresh whenever the log does.
  const day = $derived((void practice.log, dayKey(new Date())));
  const grid = $derived(gridOf(practice.log, day));
  const totals = $derived(totalsOf(grid, day));
  const streak = $derived(streakOf(practice.log, day));

  let root: HTMLDivElement;
  let scroller: HTMLDivElement;
  let hover = $state<{ cell: Cell; x: number; y: number; side: 'left' | 'right' } | null>(null);

  const plural = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`;
  const dateLabel = (key: string) => dateOf(key).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  /** What a day's square says on hover: its activities, then as facts what they were and the time they took. */
  function describe(cell: Cell): { head: string; detail: string[] } {
    const counts = practice.log[cell.day]?.counts ?? {};
    const parts = (Object.keys(NAMES) as Activity[]).filter((a) => counts[a]).map((a) => plural(counts[a] ?? 0, NAMES[a]));
    const minutes = Math.round(cell.seconds / 60);
    const head = `${cell.count ? plural(cell.count, ['activity', 'activities']) : 'No activities'} on ${dateLabel(cell.day)}`;
    return { head, detail: minutes ? [...parts, `${minutes} min`] : parts };
  }

  function onpointerover(event: PointerEvent) {
    const target = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-day]') : null;
    const cell = target && grid.weeks.flat().find((c) => c.day === target.dataset.day);
    if (!target || !cell || cell.future) return (hover = null);
    const box = target.getBoundingClientRect();
    const frame = root.getBoundingClientRect();
    const x = box.left - frame.left + box.width / 2;
    // The tip hangs towards the middle, so it isn't cut off at either edge.
    const side = x < frame.width / 2 ? 'left' : 'right';
    hover = { cell, x, y: box.top - frame.top, side };
  }

  // A finger leaves a day as it lifts: its tip stays up until the next touch somewhere else, or
  // until the finger scrolls the grid instead (the browser cancels its pointer).
  function onpointerleave(event: PointerEvent) {
    if (event.pointerType === 'mouse') hover = null;
  }

  function onpointerdown(event: PointerEvent) {
    if (!(event.target instanceof Element && event.target.closest('#activityGrid [data-day]'))) hover = null;
  }

  // This week is at the right: on a narrow screen, keep it in view. The grid is drawn while
  // Today is hidden, with no width, so this waits for it to have one (and follows a rotation).
  onMount(() => {
    const observer = new ResizeObserver(() => (scroller.scrollLeft = scroller.scrollWidth));
    observer.observe(scroller);
    return () => observer.disconnect();
  });
</script>

<svelte:document {onpointerdown} />

<div class="activity" bind:this={root}>
  <div class="activity-head">
    <h2 id="activityTitle">{plural(totals.year, ['activity', 'activities'])} in the last year</h2>
    <span class="activity-week facts" id="activityWeek"
      ><span>Practised <b>{totals.week}</b> of the last 7 days</span> <span><b>{totals.today}</b> today</span></span
    >
    <span class="streak" class:lit={streak.today} id="activityStreak" title="Days you practised, in a row. A day off between two doesn't break it.">
      <strong>{streak.days}</strong> day streak
    </span>
  </div>
  <p class="hint streak-note" id="activityStreakNote">
    {#if streak.today}Today counts. A day off won't break it.
    {:else if streak.days}Anything you play today adds to it. A day off won't break it.
    {:else}Play anything to start a streak. A day off won't break it.{/if}
  </p>
  <div class="activity-scroll" bind:this={scroller}>
    <div class="activity-plot" style:--weeks={grid.weeks.length}>
      <div class="activity-months" aria-hidden="true">
        {#each grid.months as month (month.week)}<span style:grid-column={month.week + 1}>{month.label}</span>{/each}
      </div>
      <div class="activity-days" aria-hidden="true">
        {#each WEEKDAYS as name, i (i)}<span>{name}</span>{/each}
      </div>
      <div
        class="activity-cells"
        id="activityGrid"
        role="img"
        aria-label="{plural(totals.year, ['activity', 'activities'])} in the last year, {totals.today} today."
        {onpointerover}
        {onpointerleave}
        onpointercancel={() => (hover = null)}
      >
        {#each grid.weeks as week (week[0].day)}
          {#each week as cell (cell.day)}
            <span class="cell level-{cell.level}" class:future={cell.future} class:today={cell.day === day} data-day={cell.day} data-count={cell.count}></span>
          {/each}
        {/each}
      </div>
    </div>
  </div>
  {#if hover}
    {@const text = describe(hover.cell)}
    <div class="activity-tip {hover.side}" id="activityTip" style:left="{hover.x}px" style:top="{hover.y}px">
      <strong>{text.head}</strong>
      {#if text.detail.length}<span class="facts">{#each text.detail as fact, i (i)}{i ? ' ' : ''}<span>{fact}</span>{/each}</span>{/if}
    </div>
  {/if}
</div>
