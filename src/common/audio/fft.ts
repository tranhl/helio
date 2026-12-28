/**
 * FFT with cached plans (bit-reversal swaps, twiddles, Hann window).
 *
 * The complex transform is the radix-2 one, with two of its stages done in each pass over the
 * arrays and each pass's twiddles laid out in the order it reads them: the same sums in the same
 * order as a stage at a time, so the same numbers to the bit, in 2.4 times less time (what's
 * saved is passes over arrays that don't fit the processor's nearest cache at 16384).
 *
 * A spectrum of n real values goes through a complex transform of half the size: the values at
 * even places as the real parts, those at odd places as the imaginary ones, then one pass to
 * untangle the two (the standard way to halve a real FFT: Sorensen, Jones, Heideman and Burrus,
 * "Real-valued fast Fourier transform algorithms", IEEE Trans. ASSP 35, 1987; Numerical Recipes'
 * realft). With the magnitude taken as a square root of squares in that pass, a 16384-sample
 * spectrum takes 140 us where it took 770. The magnitudes differ from the complex transform's in
 * the last digit of a double at most: as float32s, 23 of 51.7 million differed over a fortieth of
 * the fuzzer's strums, each by one unit in its last place, and the fuzzer's 44,870 outcomes are
 * the same on both (see docs/tests.md).
 */
import type { FftPlan } from './fft.types.ts';

const plans = new Map<number, FftPlan>();

function getPlan(n: number): FftPlan {
  let plan = plans.get(n);
  if (plan) return plan;
  const levels = Math.log2(n);
  if (!Number.isInteger(levels)) throw new Error(`FFT size must be a power of two, got ${n}`);
  const pairs: number[] = [];
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let bit = 0, x = i; bit < levels; bit++, x >>>= 1) r = (r << 1) | (x & 1);
    if (r > i) pairs.push(i, r);
  }
  const cos = new Float64Array(n >> 1);
  const sin = new Float64Array(n >> 1);
  for (let i = 0; i < n >> 1; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sin[i] = Math.sin((2 * Math.PI * i) / n);
  }
  const odd = levels % 2 === 1;
  const table: number[] = [];
  for (let m = odd ? 2 : 1; 4 * m <= n; m *= 4) {
    const stepA = n / (2 * m);
    const stepB = n / (4 * m);
    for (let j = 0; j < m; j++) table.push(cos[j * stepA], sin[j * stepA], cos[j * stepB], sin[j * stepB], cos[(j + m) * stepB], sin[(j + m) * stepB]);
  }
  const window = new Float64Array(n);
  let windowSum = 0;
  for (let i = 0; i < n; i++) {
    window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
    windowSum += window[i];
  }
  plan = { n, swaps: Uint32Array.from(pairs), odd, stages: Float64Array.from(table), cos, sin, window, windowSum, re: new Float64Array(n), im: new Float64Array(n) };
  plans.set(n, plan);
  return plan;
}

function transform(re: Float64Array, im: Float64Array, plan: FftPlan): void {
  const { n, swaps, stages } = plan;
  for (let s = 0; s < swaps.length; s += 2) {
    const i = swaps[s];
    const j = swaps[s + 1];
    const r = re[i];
    re[i] = re[j];
    re[j] = r;
    const m = im[i];
    im[i] = im[j];
    im[j] = m;
  }
  let m = 1;
  if (plan.odd) {
    for (let a = 0; a < n; a += 2) {
      const tre = re[a + 1];
      const tim = im[a + 1];
      re[a + 1] = re[a] - tre;
      im[a + 1] = im[a] - tim;
      re[a] += tre;
      im[a] += tim;
    }
    m = 2;
  }
  for (let at = 0; 4 * m <= n; at += 6 * m, m *= 4) {
    const size = 4 * m;
    for (let start = 0; start < n; start += size) {
      for (let j = 0, t = at; j < m; j++, t += 6) {
        const i0 = start + j;
        const i1 = i0 + m;
        const i2 = i1 + m;
        const i3 = i2 + m;
        const cA = stages[t];
        const sA = stages[t + 1];
        let tre = re[i1] * cA + im[i1] * sA;
        let tim = im[i1] * cA - re[i1] * sA;
        const r1 = re[i0] - tre;
        const m1 = im[i0] - tim;
        const r0 = re[i0] + tre;
        const m0 = im[i0] + tim;
        tre = re[i3] * cA + im[i3] * sA;
        tim = im[i3] * cA - re[i3] * sA;
        const r3 = re[i2] - tre;
        const m3 = im[i2] - tim;
        const r2 = re[i2] + tre;
        const m2 = im[i2] + tim;
        const cB = stages[t + 2];
        const sB = stages[t + 3];
        tre = r2 * cB + m2 * sB;
        tim = m2 * cB - r2 * sB;
        re[i2] = r0 - tre;
        im[i2] = m0 - tim;
        re[i0] = r0 + tre;
        im[i0] = m0 + tim;
        const cC = stages[t + 4];
        const sC = stages[t + 5];
        tre = r3 * cC + m3 * sC;
        tim = m3 * cC - r3 * sC;
        re[i3] = r1 - tre;
        im[i3] = m1 - tim;
        re[i1] = r1 + tre;
        im[i1] = m1 + tim;
      }
    }
  }
}

/** In-place forward FFT of (re, im). */
export function fft(re: Float64Array, im: Float64Array): void {
  transform(re, im, getPlan(re.length));
}

/**
 * The magnitudes of the FFT of n real values, bins 0 … n/2 − 1, each times `scale`, into `out`.
 * The values are given as the half-size plan's scratch: re holds those at even places, im those at odd.
 */
function halfMagnitudes(plan: FftPlan, half: FftPlan, out: Float32Array | Float64Array, scale: number): void {
  const { re, im } = half;
  transform(re, im, half);
  const h = half.n;
  const { cos, sin } = plan;
  const s2 = scale / 2;
  for (let k = 0; k < h; k++) {
    const j = k === 0 ? 0 : h - k;
    const er = re[k] + re[j];
    const ei = im[k] - im[j];
    const dr = re[k] - re[j];
    const di = im[k] + im[j];
    const c = cos[k];
    const s = sin[k];
    const xr = er - dr * s + di * c;
    const xi = ei - dr * c - di * s;
    out[k] = Math.sqrt(xr * xr + xi * xi) * s2;
  }
}

/** Hann-windowed magnitude spectrum (bins 0 … n/2 − 1), scaled so a sine of amplitude A centred on a bin reads A. */
export function magnitudeSpectrum(samples: Float32Array): Float32Array {
  const n = samples.length;
  const plan = getPlan(n);
  const half = getPlan(n >> 1);
  const { window } = plan;
  const { re, im } = half;
  for (let i = 0, p = 0; p < n; i++, p += 2) {
    re[i] = samples[p] * window[p];
    im[i] = samples[p + 1] * window[p + 1];
  }
  const out = new Float32Array(n >> 1);
  halfMagnitudes(plan, half, out, 2 / plan.windowSum);
  return out;
}

/** The magnitudes of the FFT of real values (a power of two of them), bins 0 … n/2 − 1, into `out`. */
export function realMagnitudes(values: Float64Array, out: Float64Array): void {
  const n = values.length;
  const plan = getPlan(n);
  const half = getPlan(n >> 1);
  const { re, im } = half;
  for (let i = 0, p = 0; p < n; i++, p += 2) {
    re[i] = values[p];
    im[i] = values[p + 1];
  }
  halfMagnitudes(plan, half, out, 1);
}
