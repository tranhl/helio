import { expect, test } from 'vitest';
import { averageTime, cardStatus, review } from './cards.ts';

test("a chord's record counts its attempts, how many were right, and how many in a row", () => {
  let card = review(undefined, 'correct', 1);
  card = review(card, 'correct', 2);
  expect([card.seen, card.correct, card.reps]).toEqual([2, 2, 2]);
  card = review(card, 'skipped');
  expect([card.seen, card.correct, card.reps], 'a miss ends the row').toEqual([3, 2, 0]);
  expect(averageTime(card), 'only changes that were played are timed').toEqual(1.5);
  expect(averageTime(undefined)).toEqual(null);
});

test('a chord is solid once it is right three times running, unless it is slow', () => {
  const right = (times: number) => Array.from({ length: times }).reduce<ReturnType<typeof review> | undefined>((card) => review(card, 'correct', 4), undefined);
  expect(cardStatus(undefined)).toEqual('new');
  expect(cardStatus(right(2))).toEqual('learning');
  expect(cardStatus(right(3))).toEqual('solid');
  expect(cardStatus(right(9), true), 'right every time, but slow').toEqual('learning');
  expect(cardStatus(review(right(9), 'wrong'))).toEqual('missed');
});
