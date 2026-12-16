import { assert, expect, test } from 'vitest';
import { mulberry32 } from '../../common/audio/testing/synth.ts';
import { ChordPicker } from '../picker.ts';
import { isSlow, lately, pickSlow } from './lately.ts';
import type { Result } from '../attempt.types.ts';
import type { RunSoFar } from './lately.types.ts';

const EIGHT = ['C', 'G', 'D', 'Em', 'Am', 'A', 'E', 'Dm'];

/** A run of these chords: "C 6" took 6 s, "C skipped" wasn't played. */
function run(played: string[], { mode = 'practice', limit = 3 }: Partial<Pick<RunSoFar, 'mode' | 'limit'>> = {}): RunSoFar {
  const each = played.map((one) => one.split(' '));
  const timed = each.map(([, how]) => Number(how));
  return {
    mode,
    limit,
    chords: each.map(([id]) => id),
    results: each.map(([, how], i) => (Number.isNaN(timed[i]) ? (how as Result) : 'correct')),
    times: timed.map((time) => (Number.isNaN(time) ? null : time)),
  };
}

/** Practises `count` chords as the app does, each taking `paceOf` seconds, after `before`. How often each came up. */
function practise(pool: string[], paceOf: (id: string) => number | 'skipped', count: number, before: RunSoFar[] = []) {
  const now = run([]);
  const picker = new ChordPicker(mulberry32(11), () => lately([...before, now]));
  picker.configure(pool, 'focus');
  const counts = Object.fromEntries(pool.map((id) => [id, 0]));
  let up = picker.next(null);
  for (let i = 0; i < count; i++) {
    assert(up, `nothing picked at ${i}`);
    counts[up]++;
    const after = picker.next(up);
    if (pool.length >= 5) expect(!now.chords.slice(-1).includes(after ?? '') && after !== up, `${after} came back within 2 changes at ${i}`).toBeTruthy();
    const pace = paceOf(up);
    now.chords.push(up);
    now.results.push(pace === 'skipped' ? 'skipped' : 'correct');
    now.times.push(pace === 'skipped' ? null : pace);
    up = after;
  }
  return counts;
}

test('the slower a chord is played, the more it comes up, right every time or not', () => {
  const pace: Record<string, number> = { C: 6, Dm: 3 };
  const counts = practise(EIGHT, (id) => pace[id] ?? 1.5, 800);
  console.info(`picks: ${EIGHT.map((id) => `${id} ${counts[id]}`).join(', ')}`);
  const quick = EIGHT.filter((id) => !pace[id]).map((id) => counts[id]);
  expect(counts.C > counts.Dm && counts.Dm > 1.5 * Math.max(...quick), 'in order of how slow they are').toBeTruthy();
  expect(counts.C > 3 * Math.max(...quick), 'the slowest by far the most').toBeTruthy();
  expect(Math.min(...quick) > 800 / 32, 'a quick chord still comes up about once in a run of 32').toBeTruthy();
});

test('chords all played at one pace come up evenly', () => {
  const counts = Object.values(practise(EIGHT, () => 2, 1600));
  expect(Math.min(...counts) > 160 && Math.max(...counts) < 240, counts.join(', ')).toBeTruthy();
});

test('runs saved before count from the first chord', () => {
  const before = [run(EIGHT.map((id) => `${id} ${id === 'Am' ? 5 : 1}`))];
  const first = Array.from({ length: 200 }, (_, i) => pickSlow(EIGHT, lately(before), [], mulberry32(i)));
  // 25 of the 32 parts of the weight are Am's.
  expect(first.filter((id) => id === 'Am').length).toBeGreaterThan(130);
});

test("a chord's time is the middle of its last five, whatever it was before", () => {
  const seconds = (...played: string[]) => lately([run(played)]).get('C')?.seconds;
  expect(seconds('C 2', 'C 2', 'C 90'), 'one long pause is passed over').toEqual(2);
  expect(seconds('C 9', 'C 9', 'C 9', 'C 9', 'C 1', 'C 1', 'C 1'), 'quick lately is quick').toEqual(1);
  expect(lately([run(['C 9', 'C 9']), run(['C 1', 'C 1', 'C 1'])]).get('C')?.seconds, 'across runs').toEqual(1);
});

test('a chord missed last time counts as slower until it is played', () => {
  const missed = run(['C skipped', ...EIGHT.slice(1).map((id) => `${id} 2`)]);
  expect(lately([run(['C 2']), missed]).get('C')).toEqual({ seconds: 2, missed: true });
  expect(lately([run(['C 2']), missed, run(['C 2'])]).get('C')).toEqual({ seconds: 2, missed: false });
  const counts = practise(EIGHT, (id) => (id === 'C' ? 'skipped' : 2), 400);
  expect(counts.C > 1.5 * Math.max(...EIGHT.slice(1).map((id) => counts[id])), `C, always skipped: ${counts.C} of 400`).toBeTruthy();
});

test('a challenge chord whose time ran out counts as the whole limit, as in the averages', () => {
  expect(lately([run(['C wrong'], { mode: 'challenge', limit: 4 })]).get('C')).toEqual({ seconds: 4, missed: true });
  expect(lately([run(['C skipped'])]).get('C'), 'a skip has no time').toEqual({ seconds: null, missed: true });
});

test('a chord never played counts as slow as the slowest', () => {
  const heard = lately([run(['C 6', 'G 1', 'D 1', 'Em 1'])]);
  const counts = { C: 0, Am: 0, G: 0 } as Record<string, number>;
  const random = mulberry32(4);
  for (let i = 0; i < 900; i++) counts[pickSlow(['C', 'Am', 'G'], heard, [], random) ?? '']++;
  expect(Math.abs(counts.C - counts.Am) < 90 && counts.G < 40, JSON.stringify(counts)).toBeTruthy();
});

test('small pools and empty pools', () => {
  const random = mulberry32(5);
  expect(pickSlow([], new Map(), [], random)).toEqual(null);
  expect(pickSlow(['E'], new Map(), ['E'], random)).toEqual('E');
  for (let i = 0; i < 20; i++) expect(pickSlow(['G', 'C'], new Map(), ['G'], random)).toEqual('C');
  for (let i = 0; i < 20; i++) expect(pickSlow(['G', 'C', 'D'], new Map(), ['D'], random) !== 'D').toBeTruthy();
});

test("a chord is slow beside the player's own middle chord", () => {
  const all = lately([run(['C 4', 'G 2', 'D 2', 'Em 2.5', 'Am 1.8'])]);
  expect(isSlow(4, all)).toBe(true);
  expect(isSlow(2.5, all)).toBe(false);
  expect([isSlow(null, all), isSlow(4, new Map())], 'nothing to go by').toEqual([false, false]);
});
