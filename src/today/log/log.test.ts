import { expect, test } from 'vitest';
import { addDays, backfill, contributions, dayKey, gridOf, levelOf, logActivity, sanitizeLog, streakOf, totalsOf } from './log.ts';
import type { PracticeLog } from './log.types.ts';

test('a day is the date where the player is, and days add across months and years', () => {
  expect(dayKey(new Date(2026, 11, 7, 23, 59))).toBe('2026-12-07');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
});

test('each thing finished adds a contribution to its day, and the seconds it took', () => {
  let log: PracticeLog = {};
  log = logActivity(log, '2026-12-07', 'chords', 95.4);
  log = logActivity(log, '2026-12-07', 'chords', 60);
  log = logActivity(log, '2026-12-07', 'exercise');
  expect(log['2026-12-07']).toEqual({ counts: { chords: 2, exercise: 1 }, seconds: 155 });
  expect(contributions(log['2026-12-07'])).toBe(3);
  expect(contributions(log['2026-12-08'])).toBe(0);
});

test('a day is shaded by how much was done', () => {
  expect([0, 1, 2, 3, 5, 6, 9, 10, 40].map(levelOf)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
});

test('the log read back keeps real days and counts, and drops the rest', () => {
  const raw = {
    '2026-12-07': { counts: { chords: 2, rhythm: 1.5, dancing: 3, scale: -1 }, seconds: 120 },
    '2026-12-06': { counts: { lesson: 1 }, seconds: 'long' },
    yesterday: { counts: { chords: 1 }, seconds: 0 },
    '2026-12-05': { counts: { chords: 0 } },
  };
  expect(sanitizeLog(raw)).toEqual({ '2026-12-07': { counts: { chords: 2 }, seconds: 120 }, '2026-12-06': { counts: { lesson: 1 }, seconds: 0 } });
  expect(sanitizeLog('nonsense')).toEqual({});
});

test('practice from before the log was kept fills it in: Chords runs and lessons finished', () => {
  const started = new Date(2026, 10, 3, 18, 30).getTime();
  const log = backfill(
    [
      { started, seconds: 80 },
      { started: started + 3_600_000, seconds: 40 },
    ],
    [new Date(2026, 10, 4, 9).toISOString(), 'not a date'],
  );
  expect(log).toEqual({ '2026-11-03': { counts: { chords: 2 }, seconds: 120 }, '2026-11-04': { counts: { lesson: 1 }, seconds: 0 } });
});

test('the grid ends with this week, a column a week from Sunday, the days to come left blank', () => {
  const today = '2026-12-07'; // a Monday
  let log: PracticeLog = {};
  for (let i = 0; i < 6; i++) log = logActivity(log, today, 'exercise');
  log = logActivity(log, '2026-12-01', 'chords');
  log = logActivity(log, '2025-12-01', 'chords'); // before the grid
  const grid = gridOf(log, today);
  expect(grid.weeks).toHaveLength(53);
  expect(grid.weeks.every((week) => week.length === 7)).toBe(true);
  const last = grid.weeks.at(-1) ?? [];
  expect(last[0].day).toBe('2026-12-06');
  expect(last[1]).toMatchObject({ day: today, count: 6, level: 3, future: false });
  expect(last[2].future).toBe(true);
  expect(grid.weeks[0][0].day).toBe('2025-12-07');
  expect(totalsOf(grid, today)).toEqual({ year: 7, today: 6, week: 2 });
  // Each month is named over the week it starts in, and the first week's month over it.
  expect(grid.months.map((m) => m.label)).toEqual(['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
  expect(grid.months[1].week).toBe(3); // Sunday 28 December's week holds 1 January
  // The first week's month isn't named when the next is named only a week or two on.
  expect(gridOf(log, '2026-12-21').months[0].label).toBe('Jan');
});

test('the streak counts the days anything was practised; a day off between two is forgiven, two in a row end it', () => {
  /** A log with something practised on each day given, days before 2026-12-07. */
  const practisedOn = (...daysBefore: number[]): PracticeLog =>
    daysBefore.reduce((log, ago, i) => logActivity(log, addDays('2026-12-07', -ago), (['chords', 'lesson', 'exercise', 'plan'] as const)[i % 4]), {});
  expect(streakOf({}, '2026-12-07')).toEqual({ days: 0, today: false });
  expect(streakOf(practisedOn(0, 1, 2), '2026-12-07')).toEqual({ days: 3, today: true });
  expect(streakOf(practisedOn(1, 2), '2026-12-07'), "today isn't missed until it's over").toEqual({ days: 2, today: false });
  expect(streakOf(practisedOn(2, 3), '2026-12-07'), 'nor is yesterday, with today still to come').toEqual({ days: 2, today: false });
  expect(streakOf(practisedOn(0, 2, 4, 5), '2026-12-07'), 'a day off between two is forgiven, each time').toEqual({ days: 4, today: true });
  expect(streakOf(practisedOn(0, 3, 4), '2026-12-07'), 'two days off in a row end it').toEqual({ days: 1, today: true });
  expect(streakOf(practisedOn(3, 4), '2026-12-07')).toEqual({ days: 0, today: false });
});
