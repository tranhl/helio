/** Sines dying away, added one at a time and rounded as each is added: how the guitar picked at random is played. */
import type { DampedSine, Phasor } from './synth.types.ts';

/**
 * Adds sines dying away to `out`, each from its strike on, in the order given.
 *
 * A sine is a pointer that one complex multiply turns and shrinks each sample: an oscillator's
 * coupled form (its 2D rotation) with a damping factor, as in Smith's "Digital Sinusoid
 * Generators" (Physical Audio Signal Processing) and Mathews and Smith's two-pole filters (SMAC
 * 2003). Against a sine and an exponential worked out for every sample it is about six times
 * faster, and moves a sample here and there by its last digits (see docs/tests.md).
 *
 * A sample of a sine waits for the one before it, and for nothing else, so four sines stepped in
 * one loop take little longer than one. Four in a row that start together are stepped that way.
 * Each is still added to a sample in its turn and rounded as it would be alone, so the sound is
 * the same to the last bit.
 *
 * The guitar picked at random plays this way (any-guitar.ts). strum() plays with Ringing, which
 * is twice as fast and moves samples by a last digit: here not one moves, so the fuzzer's figures
 * and the points learned from that guitar stay as they are.
 */
export function dampedSines(out: Float32Array, sines: DampedSine[]): void {
  const phasors = sines.map((sine) => phasorOf(sine, out.length));
  for (let at = 0; at < phasors.length; ) {
    const [a, b, c, d] = phasors.slice(at, at + 4);
    if (d && b.first === a.first && c.first === a.first && d.first === a.first) {
      four(out, a, b, c, d);
      at += 4;
    } else {
      one(out, a);
      at++;
    }
  }
}

function phasorOf({ hz, amp, decay, phase, since, sampleRate }: DampedSine, length: number): Phasor {
  // The first sample at or after the strike.
  let first = Math.max(0, Math.ceil(-since * sampleRate) - 1);
  while (first < length && since + first / sampleRate < 0) first++;
  const t = since + first / sampleRate;
  const turn = (2 * Math.PI * hz) / sampleRate;
  const fade = Math.exp(-decay / sampleRate);
  const loud = amp * Math.exp(-decay * t);
  const angle = 2 * Math.PI * hz * t + phase;
  return { first, x: loud * Math.cos(angle), y: loud * Math.sin(angle), cos: Math.cos(turn) * fade, sin: Math.sin(turn) * fade };
}

function one(out: Float32Array, { first, x, y, cos, sin }: Phasor): void {
  for (let i = first; i < out.length; i++) {
    out[i] += y;
    const turned = x * cos - y * sin;
    y = x * sin + y * cos;
    x = turned;
  }
}

function four(out: Float32Array, a: Phasor, b: Phasor, c: Phasor, d: Phasor): void {
  let { x: ax, y: ay } = a;
  let { x: bx, y: by } = b;
  let { x: cx, y: cy } = c;
  let { x: dx, y: dy } = d;
  const { cos: aCos, sin: aSin } = a;
  const { cos: bCos, sin: bSin } = b;
  const { cos: cCos, sin: cSin } = c;
  const { cos: dCos, sin: dSin } = d;
  for (let i = a.first; i < out.length; i++) {
    // Rounded to a float after each, as four passes over the samples would.
    out[i] = Math.fround(Math.fround(Math.fround(out[i] + ay) + by) + cy) + dy;
    const aTurned = ax * aCos - ay * aSin;
    ay = ax * aSin + ay * aCos;
    ax = aTurned;
    const bTurned = bx * bCos - by * bSin;
    by = bx * bSin + by * bCos;
    bx = bTurned;
    const cTurned = cx * cCos - cy * cSin;
    cy = cx * cSin + cy * cCos;
    cx = cTurned;
    const dTurned = dx * dCos - dy * dSin;
    dy = dx * dSin + dy * dCos;
    dx = dTurned;
  }
}
