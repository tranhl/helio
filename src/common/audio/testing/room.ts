/**
 * Test helpers: the app's own sounds as the microphone hears them, through the speakers and a
 * room, for the echo canceller's tests (echo.test.ts) and the note timing's.
 */
import { mulberry32 } from './synth.ts';
import type { Leak, Played, RoomOptions } from './room.types.ts';

const REACH = 16; // samples either side a sound placed between samples is spread over

/** Adds `sound` to `into` from sample `at`, which needn't be a whole one. */
export function place(into: Float32Array, sound: Float32Array, at: number, gain = 1): void {
  const whole = Math.floor(at);
  const part = at - whole;
  if (part === 0) {
    for (let i = Math.max(0, -whole); i < sound.length && whole + i < into.length; i++) into[whole + i] += gain * sound[i];
    return;
  }
  const kernel = new Float64Array(2 * REACH + 1);
  for (let k = -REACH; k <= REACH; k++) {
    const t = k - part;
    const sinc = t === 0 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t);
    kernel[k + REACH] = Math.abs(t) < REACH ? sinc * (0.5 + 0.5 * Math.cos((Math.PI * t) / REACH)) : 0;
  }
  for (let m = -REACH; m < sound.length + REACH; m++) {
    const i = whole + m;
    if (i < 0 || i >= into.length) continue;
    let sum = 0;
    for (let k = Math.max(-REACH, m - sound.length + 1); k <= Math.min(REACH, m); k++) sum += kernel[k + REACH] * sound[m - k];
    into[i] += gain * sum;
  }
}

const paths = new Map<string, Float32Array>(); // each room made so far, by its options
const echoes = new WeakMap<Float32Array, WeakMap<Float32Array, Float32Array>>(); // each sound through each path

/**
 * The path from the speakers to the microphone, as what a single sample played becomes: the
 * sound straight across, the room's reflections over the next 80 ms, and the colour the
 * speakers and the mic give it all. The same room is the same array each time, to be read only:
 * a sound through it is then made once in a test file (see heardBack), where a click through
 * the room for every run played was a ninth of the unit tests' time.
 */
export function roomPath({ sampleRate = 48000, seed = 1, reflectionsDb = -10, movedShare = 0, movedBy = 0 }: RoomOptions = {}): Float32Array {
  const key = [sampleRate, seed, reflectionsDb, movedShare, movedBy].join(' ');
  let path = paths.get(key);
  if (!path) paths.set(key, (path = madePath(sampleRate, seed, reflectionsDb, movedShare, movedBy)));
  return path;
}

function madePath(sampleRate: number, seed: number, reflectionsDb: number, movedShare: number, movedBy: number): Float32Array {
  const rand = mulberry32(seed * 31 + 5);
  const shift = mulberry32(seed * 77 + 9);
  const reflections = Array.from({ length: 60 }, () => {
    const ms = 1 + 80 * rand() ** 1.5;
    return { at: (ms / 1000) * sampleRate, strength: (rand() < 0.5 ? -1 : 1) * rand() * Math.exp(-ms / 20) };
  });
  const scale = Math.sqrt(10 ** (reflectionsDb / 10) / reflections.reduce((sum, r) => sum + r.strength ** 2, 0));
  const dry = new Float32Array(Math.round(0.15 * sampleRate));
  dry[0] = 1;
  reflections.forEach((r, i) => {
    const moved = i < movedShare * reflections.length ? (2 * shift() - 1) * movedBy : 0;
    place(dry, Float32Array.of(1), r.at + moved, r.strength * scale);
  });
  return convolve(dry, Float32Array.of(1, -0.35, 0.18, -0.08, 0.05)).subarray(0, dry.length);
}

export function convolve(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(a.length + b.length - 1);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 0) continue;
    for (let j = 0; j < b.length; j++) out[i + j] += a[i] * b[j];
  }
  return out;
}

/** What the microphone hears of the sounds played, `length` samples of it: each through the path, late by the delay. */
export function heardBack(played: Played[], length: number, { sampleRate = 48000, delay, driftPpm = 0, path, pathAfter = path, moved = Infinity }: Leak): Float32Array {
  const out = new Float32Array(length);
  for (const { sound, at, level } of played) {
    const by = at >= moved ? pathAfter : path;
    let through = echoes.get(by);
    if (!through) echoes.set(by, (through = new WeakMap()));
    let echo = through.get(sound);
    if (!echo) through.set(sound, (echo = convolve(sound, by)));
    place(out, echo, (at + delay) * sampleRate + driftPpm * 1e-6 * at * sampleRate, level);
  }
  return out;
}

/**
 * A pure tone, rising gently and dying away, well above the notes the app listens for: as the
 * sound cues are, and as the metronome's click was. The accent is higher and louder.
 */
export function toneClick(accent: boolean, sampleRate = 48000): Float32Array {
  const [attack, length] = [0.005, 0.045];
  const out = new Float32Array(Math.round(length * sampleRate));
  for (let i = 0; i < out.length; i++) {
    const t = i / sampleRate;
    const strength = t < attack ? 1e-4 ** (1 - t / attack) : 1e-4 ** ((t - attack) / (length - attack));
    out[i] = (accent ? 0.6 : 0.38) * strength * Math.sin(2 * Math.PI * (accent ? 8400 : 7000) * t);
  }
  return out;
}
