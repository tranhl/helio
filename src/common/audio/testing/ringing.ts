import type { DampedSine } from './synth.types.ts';
import type { Together } from './ringing.types.ts';

/** How many sines are stepped in one loop (see six()). */
const WIDE = 6;

/** Where a string's sines are summed before they are rounded: kept from one string to the next, so its memory is asked for once. */
let sums = new Float64Array(0);

/** A sine is dropped once it's quieter than this, 180 dB under a full-scale sample: all of a strum's dropped sines together stay under the last digit a float holds beside one. */
const QUIET = 1e-9;

/**
 * Sines dying away, summed: a string's sound, played as far as anyone has asked for. Asked for
 * more, it plays on from where it stopped, so nothing is made twice.
 *
 * Each sine is a two-pole resonator left to ring, the direct form: a sample is made from the two
 * before it with two multiplies, y[n] = 2r cos(w) y[n-1] - r² y[n-2]. It is the direct-form
 * resonator of Smith's "Digital Sinusoid Generators" (Physical Audio Signal Processing) with its
 * damping r left in. With coarse numbers it is poor at low notes, which is what the coupled form
 * is for (see damped-sines.ts); in 64-bit floats it lands within 214 dB of the sine and the
 * exponential worked out exactly, over four seconds of a low E (see docs/tests.md).
 *
 * A sample of a sine waits only for the two before it, so six sines are stepped in one loop. They
 * are summed in 64 bits and rounded to a float once, which lands nearer the exact sum than adding
 * each to a float in its turn.
 *
 * A sine is dropped once it has died away under QUIET, as modal synthesis stops mixing a mode
 * (mode truncation: Raghuvanshi and Lin, "Interactive Sound Synthesis for Large Scale
 * Environments", 2006). They dropped modes at 90 dB under full scale and found it could hardly
 * be heard; this is 90 dB lower still.
 */
export class Ringing {
  private readonly groups: Together[] = [];
  private sound = new Float32Array(0);

  constructor(sines: DampedSine[]) {
    for (const sine of sines) {
      const { first, last, now, before, a1, a2 } = struck(sine);
      let group = this.groups.at(-1);
      if (!group || group.first !== first || group.count === WIDE) {
        // The places not taken stay at zero: sines that make no sound.
        group = { first, last: first, count: 0, state: new Float64Array(2 * WIDE), rule: new Float64Array(2 * WIDE) };
        this.groups.push(group);
      }
      group.state.set([now, before], 2 * group.count);
      group.rule.set([a1, a2], 2 * group.count);
      group.last = Math.max(group.last, last);
      group.count++;
    }
  }

  /** The bytes its sound takes so far. */
  get bytes(): number {
    return this.sound.byteLength;
  }

  /** Its sound, `length` samples at least. It is the array kept here: read it, don't write to it. */
  first(length: number): Float32Array {
    if (length > this.sound.length) this.playOn(length);
    return this.sound;
  }

  private playOn(length: number): void {
    const from = this.sound.length;
    if (sums.length < length - from) sums = new Float64Array(length - from);
    const sum = sums.subarray(0, length - from).fill(0);
    for (const { first, last, state, rule } of this.groups) {
      const start = Math.max(from, first);
      const end = Math.min(length, last);
      if (start < end) six(sum, start - from, end - from, state, rule);
    }
    const longer = new Float32Array(length);
    longer.set(this.sound);
    longer.set(sum, from);
    this.sound = longer;
  }
}

/** Where a sine starts and stops, its sample there and the one before, and the two numbers that make each sample from the two before it. */
function struck({ hz, amp, decay, phase, since, sampleRate }: DampedSine) {
  // The first sample at or after the strike.
  let first = Math.max(0, Math.ceil(-since * sampleRate) - 1);
  while (since + first / sampleRate < 0) first++;
  const t = since + first / sampleRate;
  const turn = (2 * Math.PI * hz) / sampleRate;
  const fade = Math.exp(-decay / sampleRate);
  const loud = amp * Math.exp(-decay * t);
  const angle = 2 * Math.PI * hz * t + phase;
  // Seconds from the strike until it is under QUIET.
  const heard = decay > 0 ? Math.log(Math.abs(amp) / QUIET) / decay : Infinity;
  const last = Math.max(first, Math.ceil((heard - since) * sampleRate));
  return { first, last, now: loud * Math.sin(angle), before: (loud / fade) * Math.sin(angle - turn), a1: 2 * fade * Math.cos(turn), a2: fade * fade };
}

/**
 * Adds six sines' samples, `from` up to `to`, to `sum`, and leaves each sine where it stopped.
 * Two samples a pass: a sine's older sample is written over with its next, turn about, so
 * nothing is moved between them.
 */
function six(sum: Float64Array, from: number, to: number, state: Float64Array, rule: Float64Array): void {
  let a1 = state[0], a2 = state[1], b1 = state[2], b2 = state[3], c1 = state[4], c2 = state[5];
  let d1 = state[6], d2 = state[7], e1 = state[8], e2 = state[9], f1 = state[10], f2 = state[11];
  const ap = rule[0], aq = rule[1], bp = rule[2], bq = rule[3], cp = rule[4], cq = rule[5];
  const dp = rule[6], dq = rule[7], ep = rule[8], eq = rule[9], fp = rule[10], fq = rule[11];
  let i = from;
  for (; i + 1 < to; i += 2) {
    sum[i] += a1 + b1 + (c1 + d1) + (e1 + f1);
    a2 = ap * a1 - aq * a2;
    b2 = bp * b1 - bq * b2;
    c2 = cp * c1 - cq * c2;
    d2 = dp * d1 - dq * d2;
    e2 = ep * e1 - eq * e2;
    f2 = fp * f1 - fq * f2;
    sum[i + 1] += a2 + b2 + (c2 + d2) + (e2 + f2);
    a1 = ap * a2 - aq * a1;
    b1 = bp * b2 - bq * b1;
    c1 = cp * c2 - cq * c1;
    d1 = dp * d2 - dq * d1;
    e1 = ep * e2 - eq * e1;
    f1 = fp * f2 - fq * f1;
  }
  if (i < to) {
    // One sample left over: a single step, and the two change places.
    sum[i] += a1 + b1 + (c1 + d1) + (e1 + f1);
    [a1, a2] = [ap * a1 - aq * a2, a1];
    [b1, b2] = [bp * b1 - bq * b2, b1];
    [c1, c2] = [cp * c1 - cq * c2, c1];
    [d1, d2] = [dp * d1 - dq * d2, d1];
    [e1, e2] = [ep * e1 - eq * e2, e1];
    [f1, f2] = [fp * f1 - fq * f2, f1];
  }
  state.set([a1, a2, b1, b2, c1, c2, d1, d2, e1, e2, f1, f2]);
}
