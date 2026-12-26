import { expect, test } from 'vitest';
import { mulberry32 } from '../../common/audio/testing/synth.ts';
import { barPosition, CALIBRATION_BPM, clampOffset, offsetFromPicks, pickOffsets } from './calibration.ts';
import type { Sound } from './calibration.types.ts';

const BEAT = 60 / CALIBRATION_BPM;

/** Sounds as loud as a pick, at these times. */
const loud = (...at: number[]): Sound[] => at.map((at) => ({ at, level: 0.1 }));

/** A pick on each of `clicks` clicks, each `late` seconds after it and up to `jitter` either side. */
const picks = (late: number, clicks = 12, jitter = 0.01, seed = 1): Sound[] => {
  const rand = mulberry32(seed);
  return loud(...Array.from({ length: clicks }, (_, click) => click * BEAT + late + (2 * rand() - 1) * jitter));
};

const ms = (offsets: number[]): number[] => offsets.map((offset) => Math.round(offset * 1000));

test('calibration: each click takes one pick from 150 ms before it to 150 ms before the next, the first of two as loud', () => {
  expect(ms(pickOffsets(loud(0.01, BEAT - 0.02, 2 * BEAT + 0.3), BEAT, 3))).toEqual([10, -20, 300]);
  // A second sound in a beat is not a second pick, and a beat with none has none.
  expect(ms(pickOffsets(loud(0.02, 0.3, 2 * BEAT + 0.02), BEAT, 3))).toEqual([20, 20]);
  // A pick 580 ms late, as through wireless headphones, is still its own click's.
  expect(ms(pickOffsets(loud(0.58, BEAT + 0.58), BEAT, 2))).toEqual([580, 580]);
  expect(pickOffsets([], BEAT)).toEqual([]);
});

test('calibration: of the sounds around a click the loudest is its pick, not the pick set on the string before it or a string brushed after', () => {
  // The pick set down 100 ms ahead of each note, a tenth as loud, and a string brushed 250 ms after, half as loud.
  const heard = [0, 1, 2].flatMap((click) => {
    const at = click * BEAT + 0.04;
    return [{ at: at - 0.1, level: 0.01 }, { at, level: 0.1 }, { at: at + 0.25, level: 0.05 }];
  });
  expect(ms(pickOffsets(heard, BEAT, 3))).toEqual([40, 40, 40]);
  // The same on every click of a calibration: the offset is the notes', where the first sound of each would give 60 ms early.
  const noted = picks(0.04, 14).flatMap((pick) => [{ at: pick.at - 0.1, level: 0.01 }, pick]);
  expect(Math.abs((offsetFromPicks(noted, BEAT) ?? NaN) - 0.04) * 1000, 'how far out, ms').toBeLessThan(5);
});

test('calibration: a click with nothing near as loud as the picks has no pick', () => {
  // The third click was missed, and a chair creaked: a fifth as loud as the picks.
  const heard = [...loud(0.04, BEAT + 0.04), { at: 2 * BEAT + 0.3, level: 0.02 }, ...loud(3 * BEAT + 0.04)];
  expect(ms(pickOffsets(heard, BEAT, 4))).toEqual([40, 40, 40]);
  // A pick half as hard as the rest is still a pick.
  const soft = [...loud(0.04, BEAT + 0.04), { at: 2 * BEAT + 0.05, level: 0.05 }, ...loud(3 * BEAT + 0.04)];
  expect(ms(pickOffsets(soft, BEAT, 4))).toEqual([40, 40, 50, 40]);
  // Every other click missed, with a quiet sound somewhere in its beat: the offset goes by the picks alone.
  const rand = mulberry32(7);
  const half = picks(0.058, 24).map((pick, click) => (click % 2 ? { at: click * BEAT + rand() * 0.5, level: 0.02 } : pick));
  expect(pickOffsets(half, BEAT).length, 'picks counted').toBe(12);
  expect(Math.abs((offsetFromPicks(half, BEAT) ?? NaN) - 0.058) * 1000, 'how far out, ms').toBeLessThan(5);
});

test('calibration: the offset is where the picks land, in whole milliseconds, whatever a few of them did', () => {
  for (const late of [0.058, 0, -0.02, 0.24]) {
    const offset = offsetFromPicks(picks(late), BEAT);
    expect(Math.abs((offset ?? NaN) - late) * 1000, `picks ${late * 1000} ms late: how far out, ms`).toBeLessThan(5);
    expect((offset ?? NaN) * 1000, 'a whole number of ms').toBeCloseTo(Math.round((offset ?? NaN) * 1000), 6);
  }
  // Two picks fumbled, 200 ms out, and one click missed: the middle of the rest stands.
  const fumbled = picks(0.058);
  fumbled[3].at += 0.2;
  fumbled[7].at -= 0.12;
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
  const settled = [...picks(0.058, 8), ...picks(0.088, 12).map((pick) => ({ ...pick, at: pick.at + 8 * BEAT }))];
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
