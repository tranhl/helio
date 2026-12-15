import { expect, test } from 'vitest';
import { placePopover } from './legend.ts';

const PHONE = { width: 375, height: 740 };

/** The popover as drawn, from where it's placed: its height, capped by the room it's given. */
const drawn = (spot: { top: number; left: number; maxHeight: number }, size: { width: number; height: number }) => ({
  top: spot.top,
  left: spot.left,
  right: spot.left + size.width,
  bottom: spot.top + Math.min(size.height, spot.maxHeight),
});

test('a legend opens under its button, right edges lined up', () => {
  const button = { top: 100, bottom: 132, right: 339 };
  expect(drawn(placePopover(button, { width: 140, height: 106 }, PHONE), { width: 140, height: 106 })).toEqual({ top: 138, left: 199, right: 339, bottom: 244 });
});

test('a legend wider than the room left of its button slides right, and one at the screen edge slides left, to stay 8 px clear', () => {
  const wide = { width: 260, height: 200 };
  expect(drawn(placePopover({ top: 354, bottom: 386, right: 196 }, wide, PHONE), wide)).toMatchObject({ left: 8, right: 268 });
  const small = { width: 100, height: 100 };
  expect(drawn(placePopover({ top: 10, bottom: 42, right: 375 }, small, PHONE), small)).toMatchObject({ left: 267, right: 367 });
});

test('a legend with no room under its button opens over it', () => {
  const size = { width: 300, height: 344 };
  expect(drawn(placePopover({ top: 428, bottom: 460, right: 339 }, size, PHONE), size)).toEqual({ top: 78, left: 39, right: 339, bottom: 422 });
});

test('a legend with room on neither side takes the roomier one and scrolls inside, still on screen', () => {
  const size = { width: 300, height: 344 };
  const short = { width: 375, height: 400 };
  const under = drawn(placePopover({ top: 150, bottom: 182, right: 339 }, size, short), size);
  expect(under).toMatchObject({ top: 188, bottom: 392 });
  const over = drawn(placePopover({ top: 250, bottom: 282, right: 339 }, size, short), size);
  expect(over).toMatchObject({ top: 8, bottom: 244 });
});
