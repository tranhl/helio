import { expect, test } from 'vitest';
import { fitPredictor, predictionError } from './predict.ts';
import { mulberry32 } from './testing/synth.ts';

const RATE = 12000;
const ORDER = 32;
const FIT = 360; // samples the predictor is fitted to: 30 ms

/** Six strings ringing on: decaying sinusoids, two of them 3 Hz apart and so beating. */
function ringing(length: number): Float64Array {
  const y = new Float64Array(length);
  [98, 123.5, 147, 196, 199, 392].forEach((hz, i) => {
    for (let n = 0; n < length; n++) y[n] += Math.exp((-n / RATE) * (2 + i)) * Math.sin((2 * Math.PI * hz * n) / RATE + i);
  });
  return y;
}

/** Mean square of x[from..to). */
function power(x: Float64Array, from: number, to: number): number {
  let sum = 0;
  for (let n = from; n < to; n++) sum += x[n] * x[n];
  return sum / (to - from);
}

/** The error left of y[FIT..2 FIT) by a predictor fitted to y[0..FIT), in dB against the sound there. */
function leftDb(y: Float64Array): number {
  const error = predictionError(y, fitPredictor(y, 0, FIT, ORDER), FIT, 2 * FIT);
  return 10 * Math.log10(power(error, FIT, 2 * FIT) / power(y, FIT, 2 * FIT));
}

test('predicting: strings ringing on are predicted past where the predictor was fitted, beating included', () => {
  expect(leftDb(ringing(2 * FIT))).toBeLessThan(-30);
});

test("predicting: a room's hiss is not", () => {
  const rand = mulberry32(1);
  const hiss = Float64Array.from({ length: 2 * FIT }, () => 2 * rand() - 1);
  expect(leftDb(hiss)).toBeGreaterThan(-3);
});

test('predicting: a string struck since, a tenth as loud as those ringing, is what the predictor leaves', () => {
  const y = ringing(3 * FIT);
  const struck = 2 * FIT;
  for (let h = 1; h <= 12; h++) {
    for (let n = struck; n < y.length; n++) y[n] += (0.1 / h) * Math.sin((2 * Math.PI * 247 * h * (n - struck)) / RATE + h);
  }
  const error = predictionError(y, fitPredictor(y, 0, FIT, ORDER), FIT, y.length);
  const before = power(error, FIT, struck);
  const after = power(error, struck, struck + 24); // the 2 ms after it
  expect(after / before, 'error in the 2 ms after it, against the error before').toBeGreaterThan(10);
  // Its energy alone would not show it: the sound is no louder there.
  expect(power(y, struck, struck + 24) / power(y, struck - 240, struck), 'energy after it, against before').toBeLessThan(1.5);
});
