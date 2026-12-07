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

/**
 * The path from the speakers to the microphone, as what a single sample played becomes: the
 * sound straight across, the room's reflections over the next 80 ms, and the colour the
 * speakers and the mic give it all.
 */
export function roomPath({ sampleRate = 48000, seed = 1, reflectionsDb = -10, movedShare = 0, movedBy = 0 }: RoomOptions = {}): Float32Array {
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
  const echoes = new Map<Float32Array, Map<Float32Array, Float32Array>>([path, pathAfter].map((p) => [p, new Map()]));
  for (const { sound, at, level } of played) {
    const through = echoes.get(at >= moved ? pathAfter : path)!;
    if (!through.has(sound)) through.set(sound, convolve(sound, at >= moved ? pathAfter : path));
    place(out, through.get(sound)!, (at + delay) * sampleRate + driftPpm * 1e-6 * at * sampleRate, level);
  }
  return out;
}

/**
 * A struck woodblock, as a click the app doesn't play (yet): two notes dying away and the knock
 * of the strike, right where a pick's attack is listened for. The accent is higher and louder.
 */
export function woodClick(accent: boolean, sampleRate = 48000): Float32Array {
  const out = new Float32Array(Math.round(0.04 * sampleRate));
  const hz = accent ? 1650 : 1100;
  const rand = mulberry32(accent ? 11 : 12);
  for (let i = 0; i < out.length; i++) {
    const t = i / sampleRate;
    const edges = Math.min(1, t / 0.0005, (out.length - i) / (0.002 * sampleRate));
    const notes = Math.exp(-t / 0.006) * Math.sin(2 * Math.PI * hz * t) + 0.5 * Math.exp(-t / 0.003) * Math.sin(2 * Math.PI * 2.76 * hz * t);
    out[i] = (accent ? 0.6 : 0.38) * edges * (notes + 0.3 * Math.exp(-t / 0.0008) * (2 * rand() - 1));
  }
  return out;
}
