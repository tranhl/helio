import { expect, test } from 'vitest';
import { DEFAULT_PICKS, sanitizePicks } from './drills.ts';

test('the picks kept are read back, and any that are not a choice are the default', () => {
  expect(sanitizePicks({ pattern: '1423', fret: 1, notes: 'quarters', ladder: false, bpm: 92 })).toEqual({
    pattern: '1423',
    fret: 1,
    notes: 'quarters',
    ladder: false,
    bpm: 92,
  });
  expect(sanitizePicks({ pattern: '4321', fret: 2, notes: 'halves', ladder: 'no', bpm: 200 })).toEqual(DEFAULT_PICKS);
  expect(sanitizePicks({ pattern: '1324', fret: '7', bpm: 90.5 })).toEqual({ ...DEFAULT_PICKS, pattern: '1324' });
  expect(sanitizePicks({ pattern: '1324', fret: 7 }), 'picks kept before the ladder could be turned off, or the note value picked').toEqual({ ...DEFAULT_PICKS, pattern: '1324', fret: 7 });
  expect(sanitizePicks(null)).toEqual(DEFAULT_PICKS);
  expect(sanitizePicks('junk')).toEqual(DEFAULT_PICKS);
});
