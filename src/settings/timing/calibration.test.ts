import { expect, test } from 'vitest';
import { mulberry32 } from '../../common/audio/testing/synth.ts';
import { barPosition, CALIBRATION_BPM, clampOffset, offsetFromPicks, pickOffsets } from './calibration.ts';

const BEAT = 60 / CALIBRATION_BPM;

/** A pick on each of `clicks` clicks, each `late` seconds after it and up to `jitter` either side. */
const picks = (late: number, clicks = 12, jitter = 0.01, seed = 1): number[] => {
  const rand = mulberry32(seed);
  return Array.from({ length: clicks }, (_, click) => click * BEAT + late + (2 * rand() - 1) * jitter);
};

test('calibration: each click takes the first pick from 150 ms before it to 150 ms before the next', () => {
  expect(pickOffsets([0.01, BEAT - 0.02, 2 * BEAT + 0.3], BEAT, 3).map((offset) => Math.round(offset * 1000))).toEqual([10, -20, 300]);
  // A second sound in a beat (the string brushed on the way back) is not a second pick, and a beat with none has none.
  expect(pickOffsets([0.02, 0.3, 2 * BEAT + 0.02], BEAT, 3).map((offset) => Math.round(offset * 1000))).toEqual([20, 20]);
  // A pick 580 ms late, as through wireless headphones, is still its own click's.
  expect(pickOffsets([0.58, BEAT + 0.58], BEAT, 2).map((offset) => Math.round(offset * 1000))).toEqual([580, 580]);
  expect(pickOffsets([], BEAT)).toEqual([]);
});

test('calibration: the offset is where the picks land, in whole milliseconds, whatever a few of them did', () => {
  for (const late of [0.058, 0, -0.02, 0.24]) {
    const offset = offsetFromPicks(picks(late), BEAT);
    expect(Math.abs((offset ?? NaN) - late) * 1000, `picks ${late * 1000} ms late: how far out, ms`).toBeLessThan(5);
    expect((offset ?? NaN) * 1000, 'a whole number of ms').toBeCloseTo(Math.round((offset ?? NaN) * 1000), 6);
  }
  // Two picks fumbled, 200 ms out, and one click missed: the middle of the rest stands.
  const fumbled = picks(0.058);
  fumbled[3] += 0.2;
  fumbled[7] -= 0.12;
  fumbled.splice(10, 1);
  expect(Math.abs((offsetFromPicks(fumbled, BEAT) ?? NaN) - 0.058) * 1000, 'how far out with two picks fumbled, ms').toBeLessThan(6);
});

test('calibration: the offset waits for four picks, then moves with each, and goes by the newest twelve', () => {
  const heard = picks(0.058, 20);
  expect(offsetFromPicks(heard.slice(0, 3), BEAT), 'three picks').toBeNull();
  for (let count = 4; count <= 20; count++) {
    expect(Math.abs((offsetFromPicks(heard.slice(0, count), BEAT) ?? NaN) - 0.058) * 1000, `after ${count} picks: how far out, ms`).toBeLessThan(8);
  }
  // The player settles 30 ms later: twelve picks on, the offset has followed them.
  const settled = [...picks(0.058, 8), ...picks(0.088, 12).map((at) => at + 8 * BEAT)];
  expect(Math.abs((offsetFromPicks(settled, BEAT) ?? NaN) - 0.088) * 1000, 'how far out once the player has settled, ms').toBeLessThan(5);
});

test('calibration: an offset stays on the bar, and the bar runs from 100 ms early to 400 ms late', () => {
  expect(clampOffset(0.0584)).toBe(0.058);
  expect(clampOffset(-0.3)).toBe(-0.1);
  expect(clampOffset(0.58)).toBe(0.4);
  expect(offsetFromPicks(picks(0.58), BEAT), 'picks past the end of the bar').toBe(0.4);
  expect(barPosition(-0.1)).toBe(0);
  expect(barPosition(0)).toBeCloseTo(0.2, 9);
  expect(barPosition(0.15)).toBeCloseTo(0.5, 9);
  expect(barPosition(0.4)).toBe(1);
  expect(barPosition(2), 'past the end').toBe(1);
});
