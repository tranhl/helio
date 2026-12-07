/**
 * The practice log, kept in this browser: for each day, how many things were finished (see
 * Activity) and how long they took. Each counts as a contribution on Today's grid, a square a
 * day for the last year, darker the more was done.
 */
import { storageKey } from '../../common/storage.ts';
import type { Activity, Cell, DayKey, DayLog, Grid, Level, PracticeLog, Streak, Totals } from './log.types.ts';

export const LOG_KEY = storageKey('practice:v1');
/** The contributions a day needs for each shade darker than none. */
export const LEVELS = [1, 3, 6, 10];
/** Weeks on the grid: a year, and the week under way. */
export const WEEKS = 53;

const ACTIVITIES: ReadonlySet<string> = new Set<Activity>(['chords', 'rhythm', 'scale', 'lesson', 'exercise', 'plan']);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

/** The day a moment falls on, in the player's time zone. */
export const dayKey = (date: Date): DayKey => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Midnight at the start of a day, in the player's time zone. */
export function dateOf(day: DayKey): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

export function addDays(day: DayKey, days: number): DayKey {
  const date = dateOf(day);
  date.setDate(date.getDate() + days);
  return dayKey(date);
}

/** Days from one day to another: rounded, as a day a clock change touches is 23 or 25 hours long. */
export const daysBetween = (from: DayKey, to: DayKey) => Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / 86_400_000);

/** A day's contributions. */
export const contributions = (day: DayLog | undefined): number => Object.values(day?.counts ?? {}).reduce((sum, n) => sum + n, 0);

export const levelOf = (count: number): Level => LEVELS.filter((least) => count >= least).length as Level;

/** The log with one more thing finished on a day. */
export function logActivity(log: PracticeLog, day: DayKey, activity: Activity, seconds = 0): PracticeLog {
  const was = log[day] ?? { counts: {}, seconds: 0 };
  const counts = { ...was.counts, [activity]: (was.counts[activity] ?? 0) + 1 };
  return { ...log, [day]: { counts, seconds: was.seconds + Math.max(0, Math.round(seconds)) } };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isCount = (value: unknown): value is number => Number.isInteger(value) && Number(value) > 0;

/** The log as stored, cleaned up: days that aren't, things that aren't known and counts that aren't counts are dropped. */
export function sanitizeLog(raw: unknown): PracticeLog {
  const log: PracticeLog = {};
  if (!isRecord(raw)) return log;
  for (const [day, value] of Object.entries(raw)) {
    if (!DAY.test(day) || !isRecord(value) || !isRecord(value.counts)) continue;
    const counts: DayLog['counts'] = {};
    for (const [activity, n] of Object.entries(value.counts)) if (ACTIVITIES.has(activity) && isCount(n)) counts[activity as Activity] = n;
    if (!Object.keys(counts).length) continue;
    const seconds = Number.isFinite(value.seconds) && Number(value.seconds) > 0 ? Math.round(Number(value.seconds)) : 0;
    log[day] = { counts, seconds };
  }
  return log;
}

/**
 * The log for a player who practised before it was kept: their Chords runs (when each started,
 * and how long it took), and when each lesson was finished.
 */
export function backfill(runs: { started: number; seconds: number }[], lessonsDone: string[]): PracticeLog {
  let log: PracticeLog = {};
  for (const run of runs) if (run.started > 0) log = logActivity(log, dayKey(new Date(run.started)), 'chords', run.seconds);
  for (const when of lessonsDone) {
    const date = new Date(when);
    if (!Number.isNaN(date.getTime())) log = logActivity(log, dayKey(date), 'lesson');
  }
  return log;
}

/** The grid up to today: WEEKS columns, the last one this week's. */
export function gridOf(log: PracticeLog, today: DayKey, weeks = WEEKS): Grid {
  const sunday = addDays(today, -dateOf(today).getDay());
  const first = addDays(sunday, -7 * (weeks - 1));
  const columns: Cell[][] = [];
  const months: Grid['months'] = [];
  for (let week = 0; week < weeks; week++) {
    const column: Cell[] = [];
    for (let weekday = 0; weekday < 7; weekday++) {
      const day = addDays(first, week * 7 + weekday);
      const count = contributions(log[day]);
      column.push({ day, count, seconds: log[day]?.seconds ?? 0, level: levelOf(count), future: day > today });
    }
    columns.push(column);
    // A month is named over the week its first day falls in; the first week's, only if there's room before the next.
    const firstOfMonth = column.find((cell) => cell.day.endsWith('-01'));
    if (firstOfMonth) months.push({ label: MONTHS[dateOf(firstOfMonth.day).getMonth()], week });
    else if (week === 0) months.push({ label: MONTHS[dateOf(column[0].day).getMonth()], week });
  }
  if (months.length > 1 && months[0].week === 0 && months[1].week < 3) months.shift();
  return { weeks: columns, months };
}

/**
 * The streak: the days anything was practised, back from today. A day off between two is
 * forgiven; two in a row end it. Today isn't missed until it's over.
 */
export function streakOf(log: PracticeLog, today: DayKey): Streak {
  const practised = (day: DayKey) => contributions(log[day]) > 0;
  const oldest = Object.keys(log).sort()[0] ?? today;
  let days = practised(today) ? 1 : 0;
  let missed = 0;
  for (let day = addDays(today, -1); day >= oldest && missed < 2; day = addDays(day, -1)) {
    if (practised(day)) {
      days += 1;
      missed = 0;
    } else missed += 1;
  }
  return { days, today: practised(today) };
}

/** Contributions on the grid and today, and the days of the last seven with any. */
export function totalsOf(grid: Grid, today: DayKey): Totals {
  const cells = grid.weeks.flat();
  const week = new Set(Array.from({ length: 7 }, (_, i) => addDays(today, -i)));
  return {
    year: cells.reduce((sum, cell) => sum + cell.count, 0),
    today: cells.find((cell) => cell.day === today)?.count ?? 0,
    week: cells.filter((cell) => week.has(cell.day) && cell.count > 0).length,
  };
}
