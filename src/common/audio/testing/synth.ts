/** Test helpers: a synthesized guitar, and a seeded random number generator. The unit tests use them, and so does the end-to-end tests' fake microphone (e2e/fake-mic.ts). */
import { STRING_MIDI } from '../../chords/chords.ts';
import type { AmpOptions, DampedSine, Phasor, SineOptions, StrumOptions } from './synth.types.ts';

/** How loud a string ringing in sympathy is (see strum()): its harmonics read about 3% to 10% of the loudest note. */
const SYMPATHETIC = 0.03;

export function mulberry32(seed: number): () => number {
  // The state the next call starts from, in an array of 32-bit integers. Kept in a variable it is
  // boxed whenever it's too big for a small integer, and a call took four times as long.
  const state = new Int32Array([(seed + 0x6d2b79f5) | 0]);
  return () => {
    const s = state[0];
    state[0] = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

/**
 * Additive model of a strummed chord. Each string is a damped, slightly inharmonic
 * harmonic series shaped by where it was plucked. Returns `length` samples starting
 * `offset` seconds after the first (lowest) string is struck.
 *
 * Options mimic real-world mess: tuning offset (cents), a laptop-style low cut,
 * background noise, muted strings, uneven string volumes, pick scrape (`pick`),
 * playing volume (`level`), fret buzz on some strings (`buzz`, `buzzAmount`), an
 * acoustic guitar's body thumping as the strum lands (`body`, `bodyHz`), open strings left
 * out of the chord ringing along quietly (`ringAlong`) or in sympathy (`sympathetic`), and an
 * electric guitar's amp (`drive`, `cabHz`: see amp()).
 */
export function strum(
  frets: number[],
  {
    sampleRate = 48000,
    offset = 0.15,
    length = 16384,
    strumMs = 10,
    cents = 0,
    noiseDb = -60,
    seed = 1,
    lowCutHz = 0,
    muted = [],
    maxHarmonic = 24,
    level = 1,
    pick = 0,
    buzz = [],
    buzzAmount = 1,
    drive = 0,
    cabHz = 0,
    body = 0,
    bodyHz = [110, 198],
    ringAlong = [],
    sympathetic = [],
  }: StrumOptions = {},
): Float32Array {
  const rand = mulberry32(seed);
  const out = new Float32Array(length);
  const string = new Float32Array(length);
  frets.forEach((fret, s) => {
    const gain = 0.5 + 0.5 * rand();
    const pluck = 0.1 + 0.12 * rand();
    const inharmonicity = 0.00005 + 0.0001 * rand();
    if (fret < 0 || muted.includes(s)) return;
    const f0 = 440 * 2 ** ((STRING_MIDI[s] + fret - 69 + cents / 100) / 12);
    const sinceStrike = offset - (s * strumMs) / 1000;
    string.fill(0);
    const fundamental = gain * Math.abs(Math.sin(Math.PI * pluck));
    const harmonics: DampedSine[] = [];
    for (let h = 1; h <= maxHarmonic; h++) {
      const fh = h * f0 * Math.sqrt(1 + inharmonicity * h * h);
      if (fh > sampleRate / 2 - 500) break;
      let amp = (gain * Math.abs(Math.sin(Math.PI * h * pluck))) / h;
      if (lowCutHz && fh < lowCutHz) amp *= (fh / lowCutHz) ** 2;
      const decay = 0.8 + 0.5 * h;
      const phase = rand() * 2 * Math.PI;
      harmonics.push({ hz: fh, amp, decay, phase, since: sinceStrike, sampleRate });
    }
    dampedSines(string, harmonics);
    // Extra randomness comes from its own generator so these options never shift the base sound.
    const noise = mulberry32(seed * 7919 + s * 131 + 17);
    if (buzz.includes(s)) {
      // The string slaps a fret on one side of each cycle while it swings wider than the
      // gap (until it has decayed to about a fifth): the swing is cut short and each contact rattles.
      const gap = 0.25 * fundamental;
      for (let i = 0; i < length; i++) {
        const contact = string[i] - gap;
        if (contact <= 0) continue;
        string[i] = gap + contact * 0.2 + buzzAmount * contact * 3 * (2 * noise() - 1);
      }
    }
    if (pick) {
      // Pick scrape: a few milliseconds of noise as each string is struck. Only the samples near them are looked at.
      const from = Math.max(0, Math.floor(-sinceStrike * sampleRate) - 1);
      const to = Math.min(length, Math.ceil((0.015 - sinceStrike) * sampleRate) + 1);
      for (let i = from; i < to; i++) {
        const t = sinceStrike + i / sampleRate;
        if (t >= 0 && t < 0.015) string[i] += pick * gain * Math.exp(-t / 0.004) * (2 * noise() - 1);
      }
    }
    for (let i = 0; i < length; i++) out[i] += string[i];
  });
  const others: DampedSine[] = [];
  // An acoustic's body thumps as the strum lands: its air and top resonances (`bodyHz`),
  // wherever this guitar has them whatever its tuning. At `body` 1 they are as loud as a string
  // at first; they die away at about 40 and 70 dB a second, within half a second. The mic's
  // low cut takes them as it takes the strings.
  if (body) {
    for (const [hz, gain, tau] of [
      [bodyHz[0], 0.8, 0.2],
      [bodyHz[1], 0.6, 0.12],
    ]) {
      const cut = lowCutHz && hz < lowCutHz ? (hz / lowCutHz) ** 2 : 1;
      others.push({ hz, amp: body * cut * gain, decay: 1 / tau, phase: 0, since: offset, sampleRate });
    }
  }
  // Open strings left out of the chord, ringing in sympathy with it: their second and third
  // harmonics, faint, dying away no faster than the chord. Their own note doesn't sound.
  for (const s of sympathetic) {
    const f0 = 440 * 2 ** ((STRING_MIDI[s] - 69 + cents / 100) / 12);
    for (const h of [2, 3]) {
      const cut = lowCutHz && h * f0 < lowCutHz ? ((h * f0) / lowCutHz) ** 2 : 1;
      others.push({ hz: h * f0, amp: SYMPATHETIC * cut, decay: 1.3, phase: 0, since: offset, sampleRate });
    }
  }
  // Open strings left out of the chord, ringing along quietly (set off by the others, or brushed).
  const along = mulberry32(seed * 104729 + 3);
  for (const s of ringAlong) {
    const f0 = 440 * 2 ** ((STRING_MIDI[s] - 69 + cents / 100) / 12);
    const sinceStrike = offset - (s * strumMs) / 1000;
    for (let h = 1; h <= maxHarmonic && h * f0 < sampleRate / 2 - 500; h++) {
      const amp = (0.12 * Math.abs(Math.sin(Math.PI * h * 0.15))) / h;
      const decay = 0.8 + 0.5 * h;
      const phase = along() * 2 * Math.PI;
      others.push({ hz: h * f0, amp, decay, phase, since: sinceStrike, sampleRate });
    }
  }
  dampedSines(out, others);
  const noiseAmp = 10 ** (noiseDb / 20) * Math.sqrt(3);
  for (let i = 0; i < length; i++) out[i] *= 0.2 * level;
  amp(out, { sampleRate, drive, cabHz });
  for (let i = 0; i < length; i++) out[i] += noiseAmp * (2 * rand() - 1);
  return out;
}

/**
 * An electric guitar amp, in place: `drive` > 0 overdrives it (soft clipping, which
 * squashes the dynamics and adds the intermodulation notes that make distortion sound
 * the way it does: about 2 is crunch, 10 high gain), and `cabHz` is where the speaker
 * cabinet rolls the top end off (two second-order low-passes).
 */
export function amp(samples: Float32Array, { sampleRate = 48000, drive = 0, cabHz = 0 }: AmpOptions = {}): Float32Array {
  if (drive > 0) for (let i = 0; i < samples.length; i++) samples[i] = 0.25 * Math.tanh(drive * samples[i]);
  if (cabHz > 0) {
    lowPass(samples, sampleRate, cabHz);
    lowPass(samples, sampleRate, cabHz);
  }
  return samples;
}

function lowPass(x: Float32Array, sampleRate: number, hz: number): void {
  const w = (2 * Math.PI * hz) / sampleRate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / Math.SQRT2;
  const b0 = (1 - cos) / 2 / (1 + alpha);
  const b1 = (1 - cos) / (1 + alpha);
  const a1 = (-2 * cos) / (1 + alpha);
  const a2 = (1 - alpha) / (1 + alpha);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
}

export function sine(freq: number, { sampleRate = 48000, length = 8192, amplitude = 1 }: SineOptions = {}): Float32Array {
  return Float32Array.from({ length }, (_, i) => amplitude * Math.sin((2 * Math.PI * freq * i) / sampleRate));
}
