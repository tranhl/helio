import { expect, test } from 'vitest';
import { countdownAt } from './countdown.ts';

test('a count-in counts its four clicks down, 4 from the first to 1 from the last, draining as it goes; it starts on the first click, and is over once the notes start', () => {
  const beat = 0.5; // 120 bpm: the clicks 2, 1.5, 1 and 0.5 s before the first beat
  const counts = [-2.2, -2, -1.6, -1.5, -0.6, -0.5, -0.1, 0, 0.2].map((at) => countdownAt(at, beat, 4)?.count ?? null);
  expect(counts).toEqual([null, 4, 4, 3, 2, 1, 1, null, null]);
  expect(countdownAt(-2, beat, 4)?.left, 'on the first click: full').toBe(1);
  expect(countdownAt(-1, beat, 4)?.left, 'halfway').toBeCloseTo(0.5);
  expect(countdownAt(-0.1, beat, 4)?.left).toBeCloseTo(0.05);
});

test('a countdown in seconds shows the seconds still to come, 3 2 1', () => {
  expect([-3, -2.5, -2, -1.2, -0.01].map((at) => countdownAt(at, 1, 3)?.count)).toEqual([3, 3, 2, 2, 1]);
});
