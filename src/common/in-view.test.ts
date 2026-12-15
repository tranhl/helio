import { expect, test } from 'vitest';
import { followTo } from './in-view.ts';

test('a view that scrolls sideways follows a stretch along: still while it and a margin either side are in sight, else the least move that brings them in', () => {
  // A view 300 wide, scrolled 100 along: it shows 100 to 400.
  expect(followTo(100, 300, 150, 300, 36), 'in sight, a margin either side').toBeNull();
  expect(followTo(100, 300, 250, 390, 36), 'moved on past the margin: the view moves on just far enough').toBe(126);
  expect(followTo(100, 300, 120, 260, 36), 'back the other way').toBe(84);
  expect(followTo(100, 300, 600, 740, 36), 'far off: brought in at the far side').toBe(476);
  expect(followTo(100, 300, 150, 420, 36), 'too little room for whole margins: what room there is, either side').toBe(135);
  expect(followTo(100, 300, 150, 500, 36), 'wider than the view: from its start').toBe(150);
});
