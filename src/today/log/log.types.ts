/** The practice log's types (see log.ts). */

/** A day, in the player's time zone: '2026-12-07'. */
export type DayKey = string;

/**
 * Something finished, which counts as a contribution on the grid: a Chords run, a Rhythm run
 * played to the end, a run of a scale box in a lesson, a lesson finished, a run of an exercise
 * in Today, and the day's whole plan.
 */
export type Activity = 'chords' | 'rhythm' | 'scale' | 'lesson' | 'exercise' | 'plan';

/** A day's practice: how many of each thing were finished, and the seconds they took (where known). */
export interface DayLog {
  counts: Partial<Record<Activity, number>>;
  seconds: number;
}

/** Every day practised, by day. */
export type PracticeLog = Record<DayKey, DayLog>;

/** How dark a day's square is: 0 for none, 4 for the most. */
export type Level = 0 | 1 | 2 | 3 | 4;

/** A day's square on the grid. `future`: a day of this week still to come, left blank. */
export interface Cell {
  day: DayKey;
  count: number;
  seconds: number;
  level: Level;
  future: boolean;
}

/** The grid: a column a week, Sunday at the top, oldest first; and the months named above it. */
export interface Grid {
  weeks: Cell[][];
  months: { label: string; week: number }[];
}

/** The grid's numbers: contributions in the whole grid and today, and the days practised in the last seven. */
export interface Totals {
  year: number;
  today: number;
  week: number;
}

/** The days practised, in a row, back from today (see streakOf); `today`, whether today is one. */
export interface Streak {
  days: number;
  today: boolean;
}
