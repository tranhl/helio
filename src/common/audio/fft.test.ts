import { expect, test } from 'vitest';
import { fft, magnitudeSpectrum, realMagnitudes } from './fft.ts';

const noise = (n: number, seed: number): Float64Array => {
  let state = seed;
  return Float64Array.from({ length: n }, () => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1);
};

/** The transform by its definition: every bin a sum over every value. */
function dft(re: Float64Array, im: Float64Array): { re: Float64Array; im: Float64Array } {
  const n = re.length;
  const out = { re: new Float64Array(n), im: new Float64Array(n) };
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) {
      const angle = (-2 * Math.PI * ((k * i) % n)) / n;
      out.re[k] += re[i] * Math.cos(angle) - im[i] * Math.sin(angle);
      out.im[k] += re[i] * Math.sin(angle) + im[i] * Math.cos(angle);
    }
  }
  return out;
}

test('the FFT is the transform by its definition, at every size from 1 to 512: an odd number of stages and an even one', () => {
  for (let n = 1; n <= 512; n *= 2) {
    const re = noise(n, n);
    const im = noise(n, n + 1);
    const want = dft(re, im);
    fft(re, im);
    let worst = 0;
    for (let k = 0; k < n; k++) worst = Math.max(worst, Math.abs(re[k] - want.re[k]), Math.abs(im[k] - want.im[k]));
    expect(worst, `size ${n}: furthest any bin is from the definition`).toBeLessThan(1e-11 * n);
  }
  expect(() => fft(new Float64Array(12), new Float64Array(12)), 'a size that is no power of two').toThrow(/power of two/);
});

test('swapping the parts on the way in and out gives the inverse, as the echo canceller uses it', () => {
  const re = noise(256, 3);
  const im = noise(256, 4);
  const [backRe, backIm] = [re.slice(), im.slice()];
  fft(backRe, backIm);
  fft(backIm, backRe);
  for (let i = 0; i < 256; i++) {
    expect(backRe[i] / 256).toBeCloseTo(re[i], 12);
    expect(backIm[i] / 256).toBeCloseTo(im[i], 12);
  }
});

test('the magnitudes of real values, through a transform of half the size, are those of the whole transform', () => {
  for (const n of [2, 4, 8, 64, 2048]) {
    const values = noise(n, 7 * n);
    const re = values.slice();
    const im = new Float64Array(n);
    fft(re, im);
    const out = new Float64Array(n / 2);
    realMagnitudes(values.slice(), out);
    let worst = 0;
    for (let k = 0; k < n / 2; k++) worst = Math.max(worst, Math.abs(out[k] - Math.hypot(re[k], im[k])));
    expect(worst, `size ${n}: furthest any bin is from the whole transform's`).toBeLessThan(1e-12 * n);
  }
});

test('a spectrum reads a sine on a bin at its amplitude, and nothing three bins away', () => {
  const n = 4096;
  const samples = Float32Array.from({ length: n }, (_, i) => 0.25 * Math.sin((2 * Math.PI * 100 * i) / n + 1));
  const mag = magnitudeSpectrum(samples);
  expect(mag.length).toBe(n / 2);
  expect(mag[100]).toBeCloseTo(0.25, 6);
  expect(mag[99]).toBeCloseTo(0.125, 6); // the Hann window puts half of it in each neighbour
  expect(mag[101]).toBeCloseTo(0.125, 6);
  expect(Math.max(mag[97], mag[103], mag[0], mag[2047])).toBeLessThan(1e-7);
  // The samples are left as they were: the listener hands the same buffer on.
  expect(samples[1]).toBeCloseTo(0.25 * Math.sin((2 * Math.PI * 100) / n + 1), 7);
});
