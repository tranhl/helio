<!--
  The contributions grid: a square for each day of the last year, a column a week, darker the
  more was finished that day (see log.ts), and the streak of days practised. Hovering a day says
  what was done.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { dateOf, dayKey, gridOf, LEVELS, streakOf, totalsOf } from './log.ts';
  import { practice } from './log.svelte.ts';
  import type { Activity, Cell } from './log.types.ts';

  const NAMES: Record<Activity, [string, string]> = {
    exercise: ['exercise run', 'exercise runs'],
    chords: ['Chords run', 'Chords runs'],
    rhythm: ['Rhythm run', 'Rhythm runs'],
    scale: ['box run in a lesson', 'box runs in lessons'],
    lesson: ['lesson finished', 'lessons finished'],
    plan: ["day's plan finished", "day's plan finished"],
  };
  const WEEKDAYS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
  /** What each shade stands for: none, then the contributions from each of LEVELS to the next. */
  const SHADES = ['None', ...LEVELS.map((least, i) => (LEVELS[i + 1] ? (LEVELS[i + 1] - 1 === least ? `${least}` : `${least} to ${LEVELS[i + 1] - 1}`) : `${least} or more`))];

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

  /** What a day's square says on hover: its contributions, what they were, and the time they took. */
  function describe(cell: Cell): { head: string; detail: string } {
    const counts = practice.log[cell.day]?.counts ?? {};
    const parts = (Object.keys(NAMES) as Activity[]).filter((a) => counts[a]).map((a) => plural(counts[a] ?? 0, NAMES[a]));
    const minutes = Math.round(cell.seconds / 60);
    const head = `${cell.count ? plural(cell.count, ['contribution', 'contributions']) : 'No contributions'} on ${dateLabel(cell.day)}`;
    return { head, detail: [parts.join(', '), minutes ? `${minutes} min` : ''].filter(Boolean).join(' · ') };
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

  // This week is at the right: on a narrow screen, keep it in view. The grid is drawn while
  // Today is hidden, with no width, so this waits for it to have one (and follows a rotation).
  onMount(() => {
    const observer = new ResizeObserver(() => (scroller.scrollLeft = scroller.scrollWidth));
    observer.observe(scroller);
    return () => observer.disconnect();
  });
</script>

<div class="contrib" bind:this={root}>
  <div class="contrib-head">
    <h2 id="contribTitle">{plural(totals.year, ['contribution', 'contributions'])} in the last year</h2>
    <span class="contrib-week" id="contribWeek">Practised {totals.week} of the last 7 days · {totals.today} today</span>
    <span class="streak" class:lit={streak.today} id="contribStreak" title="Days you practised, in a row. A day off between two doesn't break it.">
      <strong>{streak.days}</strong> day streak
    </span>
  </div>
  <p class="hint streak-note" id="contribStreakNote">
    {#if streak.today}Today counts. A day off won't break it.
    {:else if streak.days}Anything you play today adds to it. A day off won't break it.
    {:else}Play anything to start a streak. A day off won't break it.{/if}
  </p>
  <div class="contrib-scroll" bind:this={scroller}>
    <div class="contrib-plot" style:--weeks={grid.weeks.length}>
      <div class="contrib-months" aria-hidden="true">
        {#each grid.months as month (month.week)}<span style:grid-column={month.week + 1}>{month.label}</span>{/each}
      </div>
      <div class="contrib-days" aria-hidden="true">
        {#each WEEKDAYS as name, i (i)}<span>{name}</span>{/each}
      </div>
      <div
        class="contrib-cells"
        id="contribGrid"
        role="img"
        aria-label="{plural(totals.year, ['contribution', 'contributions'])} in the last year, {totals.today} today."
        {onpointerover}
        onpointerleave={() => (hover = null)}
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
    <div class="contrib-tip {hover.side}" id="contribTip" style:left="{hover.x}px" style:top="{hover.y}px">
      <strong>{text.head}</strong>
      {#if text.detail}<span>{text.detail}</span>{/if}
    </div>
  {/if}
  <div class="contrib-legend" aria-hidden="true">
    <span>Less</span>
    {#each SHADES as shade, level (level)}<span class="cell level-{level}" title={shade}></span>{/each}
    <span>More</span>
  </div>
</div>
