import { expect, test } from 'vitest';
import { CHORDS } from '../common/chords/chords.ts';
import { STRICTNESS, voicingChecks, withTone } from '../common/audio/chroma.ts';
import { heardOf, judgeFull } from '../common/audio/testing/strums.ts';

// The slowest of the Distorted tone's tests (see distortion.test.ts), in a file of its own so it runs beside the rest.
const distorted = withTone(STRICTNESS.normal, 'distorted');
const amp = (drive: number, seed: number) => ({ seed, drive, cabHz: 4500, offset: 0.3 });

test('on a Distorted tone, most mistakes are still caught', () => {
  // Measured through high gain (drive 10). Distortion fills in some of what a mistake
  // takes away or adds, so fewer are heard than on a clean tone (where all are).
  let leftOut = 0, leftOutCaught = 0, fretOff = 0, fretOffCaught = 0, extra = 0, extraCaught = 0, wrong = 0, wrongAccepted = 0;
  for (const chord of CHORDS) {
    const opts = amp(10, 1);
    const judge = (frets: number[]) => judgeFull(heardOf(frets, opts), chord.id, distorted).ok;
    for (const { string } of voicingChecks(chord.frets).sounding) {
      leftOut++;
      if (!judge(chord.frets.map((f, s) => (s === string ? -1 : f)))) leftOutCaught++;
    }
    chord.frets.forEach((fret, string) => {
      const changed = chord.frets.map((f, s) => (s !== string ? f : fret < 0 ? 0 : f + 1));
      if (fret < 0) {
        extra++;
        if (!judge(changed)) extraCaught++;
      } else {
        fretOff++;
        if (!judge(changed)) fretOffCaught++;
      }
    });
    for (const other of CHORDS) {
      if (other.id === chord.id) continue;
      wrong++;
      if (judge(other.frets)) wrongAccepted++;
    }
  }
  const rate = (n: number, of: number) => n / of;
  expect(rate(leftOutCaught, leftOut), 'strings left out caught').toBeGreaterThan(0.65);
  expect(rate(fretOffCaught, fretOff), 'strings a fret off caught').toBeGreaterThan(0.75);
  expect(rate(extraCaught, extra), 'muted strings ringing caught').toBeGreaterThan(0.55);
  expect(rate(wrongAccepted, wrong), 'wrong chords accepted').toBeLessThan(0.01);
});
