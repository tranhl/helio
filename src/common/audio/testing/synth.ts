/** Test helpers: a synthesized guitar, and a seeded random number generator. The unit tests use them, and so does the end-to-end tests' fake microphone (e2e/fake-mic.ts). */
import { STRING_MIDI } from '../../chords/chords.ts';
import { Kept } from './kept.ts';
import { Ringing } from './ringing.ts';
import type { AmpOptions, DampedSine, SineOptions, StrumOptions } from './synth.types.ts';

/** How loud a string ringing in sympathy is (see strum()): its harmonics read about 3% to 10% of the loudest note. */
const SYMPATHETIC = 0.03;

export function mulberry32(seed: number): () => number {
  const state = seeded(seed);
  return () => next(state);
}

/**
 * The state a generator starts from (see mulberry32), in an array of 32-bit integers. Kept in a
 * variable it is boxed whenever it's too big for a small integer, and a call took four times as long.
 */
const seeded = (seed: number) => new Int32Array([(seed + 0x6d2b79f5) | 0]);

function next(state: Int32Array): number {
  const s = state[0];
  state[0] = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), s | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Writes `mixed`, scaled by `gain`, to `sound` with noise up to `loud` either way: a number from
 * the generator for each sample, the same numbers next() gives. The generator is stepped here,
 * its state in a local, in the pass that scales the strum: a pass to scale and then a call for
 * every sample took twice as long.
 */
function withNoise(sound: Float32Array, mixed: Float32Array, gain: number, loud: number, state: Int32Array): void {
  let s = state[0];
  for (let i = 0; i < sound.length; i++) {
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    s = (s + 0x6d2b79f5) | 0;
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    sound[i] = Math.fround(mixed[i] * gain) + loud * (2 * (((t ^ (t >>> 14)) >>> 0) / 4294967296) - 1);
  }
  state[0] = s;
}

/** The most memory strums made already are kept in, and as much again for their strings (see strum()): bytes. */
const ROOM = 64e6;
const strums = new Kept<Float32Array>(ROOM, (sound) => sound.byteLength);
const strings = new Kept<Ringing>(ROOM, (string) => string.bytes);

/** Where a strum is mixed, and each string in turn: kept from one strum to the next, so their memory is asked for once. */
let mixing = new Float32Array(0);
let plucked = new Float32Array(0);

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
 *
 * A strum's samples don't depend on how many are asked for (but for one case, below), so each
 * strum made is kept, the longest of it, and the same strum asked for again is cut from that. So
 * is each string's sound before its buzz and pick: the tests play the same strings in many strums.
 */
export function strum(frets: number[], options: StrumOptions = {}): Float32Array {
  const { length, ...how } = filledIn(options);
  // A string that buzzes draws its pick's noise after its buzz's, which is drawn all the way along: such a strum is kept at its own length only.
  const whole = how.pick && how.buzz.length ? length : '';
  const key = `${frets}|${Object.values(how).join('|')}|${whole}`;
  const made = strums.get(key);
  if (made && made.length >= length) return made.slice(0, length);
  const sound = play(frets, length, how);
  strums.put(key, sound);
  // The caller's own copy: the one kept must stay as it is.
  return sound.slice();
}

/** Every option, the ones left out at what they are by default. */
function filledIn({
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
}: StrumOptions): Required<StrumOptions> {
  return { sampleRate, offset, length, strumMs, cents, noiseDb, seed, lowCutHz, muted, maxHarmonic, level, pick, buzz, buzzAmount, drive, cabHz, body, bodyHz, ringAlong, sympathetic };
}

/** A strum made from nothing but its strings' sounds, where those are kept. */
function play(
  frets: number[],
  length: number,
  { sampleRate, offset, strumMs, cents, noiseDb, seed, lowCutHz, muted, maxHarmonic, level, pick, buzz, buzzAmount, drive, cabHz, body, bodyHz, ringAlong, sympathetic }: Omit<Required<StrumOptions>, 'length'>,
): Float32Array {
  const rand = seeded(seed);
  // How many numbers the strings have drawn: with the seed, it says what every later one will be.
  let drawn = 0;
  const draw = () => (drawn++, next(rand));
  if (mixing.length < length) [mixing, plucked] = [new Float32Array(length), new Float32Array(length)];
  const out = mixing.subarray(0, length);
  const string = plucked.subarray(0, length);
  let sounding = 0;
  frets.forEach((fret, s) => {
    const before = drawn;
    const gain = 0.5 + 0.5 * draw();
    const pluck = 0.1 + 0.12 * draw();
    const inharmonicity = 0.00005 + 0.0001 * draw();
    if (fret < 0 || muted.includes(s)) return;
    const f0 = 440 * 2 ** ((STRING_MIDI[s] + fret - 69 + cents / 100) / 12);
    const sinceStrike = offset - (s * strumMs) / 1000;
    const fundamental = gain * Math.abs(Math.sin(Math.PI * pluck));
    const harmonics: DampedSine[] = [];
    for (let h = 1; h <= maxHarmonic; h++) {
      const fh = h * f0 * Math.sqrt(1 + inharmonicity * h * h);
      if (fh > sampleRate / 2 - 500) break;
      let amp = (gain * Math.abs(Math.sin(Math.PI * h * pluck))) / h;
      if (lowCutHz && fh < lowCutHz) amp *= (fh / lowCutHz) ** 2;
      const decay = 0.8 + 0.5 * h;
      const phase = draw() * 2 * Math.PI;
      harmonics.push({ hz: fh, amp, decay, phase, since: sinceStrike, sampleRate });
    }
    // All that the string's sines depend on. The low cut counts only where it reaches the string's lowest harmonic.
    const cut = harmonics.length && harmonics[0].hz < lowCutHz ? lowCutHz : 0;
    const key = [seed, before, f0, sinceStrike, cut, maxHarmonic, sampleRate].join('|');
    const ringing = strings.get(key) ?? new Ringing(harmonics);
    string.set(ringing.first(length).subarray(0, length));
    strings.put(key, ringing);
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
    // The first string is copied in, the rest added to it.
    if (sounding++) for (let i = 0; i < length; i++) out[i] += string[i];
    else out.set(string);
  });
  if (!sounding) out.fill(0);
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
  if (others.length) {
    // Kept like a string, under all they depend on: only the strings ringing along draw from the seed.
    const key = ['others', offset, strumMs, cents, lowCutHz, maxHarmonic, sampleRate, body, bodyHz, sympathetic, ringAlong, ringAlong.length ? seed : ''].join('|');
    const ringing = strings.get(key) ?? new Ringing(others);
    const more = ringing.first(length);
    strings.put(key, ringing);
    for (let i = 0; i < length; i++) out[i] += more[i];
  }
  let gain = 0.2 * level;
  if (drive > 0 || cabHz > 0) {
    // An amp takes the strum at its level.
    for (let i = 0; i < length; i++) out[i] *= gain;
    amp(out, { sampleRate, drive, cabHz });
    gain = 1;
  }
  // The strum's own samples are written once, here: the rest was mixed in memory used again for the next.
  const sound = new Float32Array(length);
  withNoise(sound, out, gain, 10 ** (noiseDb / 20) * Math.sqrt(3), rand);
  return sound;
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
