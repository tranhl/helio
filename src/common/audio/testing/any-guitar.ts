/**
 * A synthesized strum on any guitar, through any mic, in any room: for finding what the chord
 * judge gets wrong (see scripts/fuzz), where synth.ts plays the same few guitars every time.
 *
 * It behaves as real recordings do in the way that matters most to the judge. Where a partial
 * falls on one of the body's resonances, the body takes its energy: loud at the strike, it's gone
 * in a third of a second, but for a faint tail (a string swings two ways, and the body takes only
 * one of them). An Em's open G string, at 196 Hz, is right where most bodies resonate.
 */
import { STRING_MIDI } from '../../chords/chords.ts';
import { amp, mulberry32 } from './synth.ts';
import type { Knobs, Mistake, Ring } from './any-guitar.types.ts';

export const SAMPLE_RATE = 44100;
/** Seconds into the recording that the strum starts. */
export const STRIKE = 0.02;
const PARTIALS = 18;
const TOP_HZ = 5000;

/** The plainest guitar there is, through a plain mic: what a failing strum is simplified towards. */
export const PLAIN: Knobs = {
  air: 105, top: 200, back: 245, body: 0, uneven: 0, room: 0, balance: 0, lowCut: 60, noise: -70, cents: 0, spread: 0,
  strumMs: 8, up: false, pluck: 0.18, thump: 0, sympathy: 0, decay: 1, drive: 0, cab: 0,
};

/** A guitar at random. One in four is an electric, through an amp driven up to a crunch. */
export function anyGuitar(random: () => number): Knobs {
  const within = (from: number, to: number) => from + (to - from) * random();
  const acoustic: Knobs = {
    air: within(92, 122), top: within(175, 230), back: within(225, 285), body: within(0, 1.3),
    uneven: within(0, 7), room: within(0, 5), balance: within(0, 5), lowCut: within(60, 220), noise: within(-72, -44),
    cents: within(-25, 25), spread: within(0, 8),
    strumMs: within(3, 35), up: random() < 0.3, pluck: within(0.08, 0.3), thump: within(0, 0.4), sympathy: within(0, 0.035), decay: within(0.7, 1.8),
    drive: 0, cab: 0,
  };
  return random() < 0.25 ? { ...acoustic, drive: within(0.3, 2.2), cab: within(3500, 6000), body: within(0, 0.3), thump: 0 } : acoustic;
}

const decibels = (db: number) => 10 ** (db / 20);
const hzOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Adds something ringing, dying away from where it starts. */
function ring(out: Float32Array, { hz, amp: loud, decay, phase, from }: Ring) {
  if (loud < 1e-5) return;
  // A phasor turned sample by sample: the same as a sine and an exponential worked out each time, and much faster.
  const turn = (2 * Math.PI * hz) / SAMPLE_RATE;
  const fade = Math.exp(-decay / SAMPLE_RATE);
  const cos = Math.cos(turn) * fade;
  const sin = Math.sin(turn) * fade;
  let x = loud * Math.cos(phase);
  let y = loud * Math.sin(phase);
  for (let i = from; i < out.length; i++) {
    out[i] += y;
    [x, y] = [x * cos - y * sin, x * sin + y * cos];
  }
}

/** The fret each string really sounds at (−1: not at all), mistake and all. */
function playedFrets(frets: number[], mistake: Mistake | null): number[] {
  return frets.map((fret, s) => {
    if (mistake?.string !== s) return fret;
    if (mistake.kind === 'silent') return -1;
    if (mistake.kind === 'extra') return 0;
    return mistake.kind === 'fret' ? fret + (mistake.by ?? 1) : fret;
  });
}

/** A strum of these frets, low E first (−1: not played), on this guitar, with the mistake if there is one. The same seed gives the same strum. */
export function strumAny(frets: number[], knobs: Knobs, mistake: Mistake | null, seed: number, seconds = 1.5): Float32Array {
  const random = mulberry32(seed);
  const spread = () => Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random()); // normally distributed
  const anyPhase = () => 2 * Math.PI * random();
  const out = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  const played = playedFrets(frets, mistake);
  const deadened = (s: number) => mistake?.kind === 'deadened' && mistake.string === s;
  const strike = Math.round(STRIKE * SAMPLE_RATE);

  // The mic and room: a gain every third of an octave, the same for every string.
  const gains = Array.from({ length: 24 }, () => spread() * knobs.room);
  const roomDb = (hz: number) => {
    const at = Math.max(0, Math.min(gains.length - 1.01, 3 * Math.log2(hz / 60)));
    const i = Math.floor(at);
    return gains[i] + (gains[i + 1] - gains[i]) * (at - i);
  };
  const resonances = [
    { hz: knobs.air, width: 7, takes: 11 },
    { hz: knobs.top, width: 13, takes: 16 },
    { hz: knobs.back, width: 12, takes: 7 },
  ];

  const order = played.flatMap((fret, s) => (fret >= 0 ? [s] : []));
  if (knobs.up) order.reverse();
  played.forEach((fret, s) => {
    // Drawn for every string, played or not, so that a mistake on one leaves the others as they were.
    const gain = decibels(spread() * knobs.balance);
    const stiffness = 0.00004 + 0.0001 * random();
    const detune = spread() * knobs.spread * 0.5;
    const partials = Array.from({ length: PARTIALS }, () => ({ unevenDb: spread() * knobs.uneven, phases: [anyPhase(), anyPhase()], beat: random() }));
    if (fret < 0) return;
    const f0 = hzOf(STRING_MIDI[s] + fret + (knobs.cents + detune) / 100);
    const from = strike + Math.round((order.indexOf(s) * knobs.strumMs * SAMPLE_RATE) / 1000);
    const dead = deadened(s) ? 28 : 0;
    partials.forEach(({ unevenDb, phases, beat }, i) => {
      const h = i + 1;
      const hz = h * f0 * Math.sqrt(1 + stiffness * h * h);
      if (hz > TOP_HZ) return;
      let taken = 0;
      let near = 0;
      for (const r of resonances) {
        const on = 1 / (1 + ((hz - r.hz) / r.width) ** 2);
        taken += on * r.takes * knobs.body;
        near = Math.max(near, on * Math.min(1, knobs.body));
      }
      const thin = hz < knobs.lowCut ? (hz / knobs.lowCut) ** 2 : 1;
      const loud = (gain * thin * Math.abs(Math.sin(Math.PI * h * knobs.pluck)) * decibels(unevenDb + roomDb(hz)) * (1 + 0.8 * near)) / h ** 0.8;
      const decay = (0.9 + 0.35 * h + 0.5 * beat) * knobs.decay;
      // Two ways of swinging: one the body takes, and one it hardly does.
      const tail = 0.6 * (1 - 0.94 * near);
      ring(out, { hz, amp: loud * (1 - tail), decay: decay + taken + dead, phase: phases[0], from });
      ring(out, { hz: hz + 0.4 * beat, amp: loud * tail, decay: 0.8 * decay + dead, phase: phases[1], from });
    });
  });

  // A string left out rings in sympathy, but only where a string that sounds drives it: at a harmonic the two share.
  frets.forEach((fret, s) => {
    const phase = anyPhase();
    if (fret >= 0 || played[s] >= 0) return;
    const open = hzOf(STRING_MIDI[s]);
    for (let h = 1; h <= 8; h++) {
      const driven = played.flatMap((f, other) => {
        if (f < 0 || deadened(other)) return [];
        const f0 = hzOf(STRING_MIDI[other] + f);
        const shared = Math.round((h * open) / f0);
        return shared >= 1 && shared <= 8 && Math.abs(shared * f0 - h * open) < 4 ? [1 / shared] : [];
      });
      if (driven.length) ring(out, { hz: h * open * 2 ** (knobs.cents / 1200), amp: knobs.sympathy * Math.max(...driven), decay: 1.3, phase, from: strike });
    }
  });
  for (const { hz, takes } of resonances) ring(out, { hz, amp: knobs.thump * random(), decay: takes, phase: anyPhase(), from: strike });

  for (let i = 0; i < out.length; i++) out[i] *= 0.12;
  if (knobs.drive) amp(out, { sampleRate: SAMPLE_RATE, drive: knobs.drive * 1.6, cabHz: knobs.cab });
  const noise = decibels(knobs.noise) * Math.sqrt(3) * 0.3;
  for (let i = 0; i < out.length; i++) out[i] += noise * (2 * random() - 1);
  return out;
}
