import { expect, test } from 'vitest';
import { chordOf } from '../chords/chords.ts';
import { magnitudeSpectrum } from './fft.ts';
import { bandLevelDb } from './chroma.ts';
import { OnsetDetector, locateOnset } from './listener.ts';
import { amp, strum, mulberry32 } from './testing/synth.ts';
import type { AmpOptions, StrumOptions } from './testing/synth.types.ts';

const SR = 48000;
const WINDOW = 16384;
const HOP = 1920; // 40 ms

const ring = (id: string, seed: number, seconds: number) => strum(chordOf(id).frets, { sampleRate: SR, length: SR * seconds, offset: 0, seed });

/** Mixes strums into one recording, each left to ring. */
function record(seconds: number, strums: { id: string; at: number; gain?: number }[]) {
  const out = new Float32Array(SR * seconds);
  for (const { id, at, gain = 1 } of strums) {
    const start = Math.round(at * SR);
    const sound = ring(id, start % 97, seconds);
    for (let i = start; i < out.length; i++) out[i] += gain * sound[i - start];
  }
  return out;
}

/** Runs the detector as the listener does: every 40 ms over the newest window. Returns onset times. */
function onsets(audio: Float32Array) {
  const detector = new OnsetDetector(SR);
  const found = [];
  for (let end = WINDOW; end <= audio.length; end += HOP) {
    const window = audio.subarray(end - WINDOW, end);
    const voiced = bandLevelDb(magnitudeSpectrum(window), SR) > -50;
    if (detector.detect(window, end / SR, voiced)) found.push(end / SR);
  }
  return found;
}

const near = (found: number[], at: number) => found.filter((t) => t >= at && t < at + 0.1);

test('onsets: one per strum, from silence and over a ringing chord', () => {
  const found = onsets(record(4, [{ id: 'Am', at: 0.6 }, { id: 'Dm', at: 1.8 }, { id: 'C', at: 3.0, gain: 0.5 }]));
  expect(found.length, `onsets at ${found.map((t) => t.toFixed(2)).join(', ')}`).toEqual(3);
  for (const at of [0.6, 1.8, 3.0]) expect(near(found, at).length, `no onset within 0.1 s of the strum at ${at} s`).toEqual(1);
});

test('onsets: a chord ringing out is not a strum', () => {
  expect(onsets(record(3, [{ id: 'G', at: 0.4 }])).filter((t) => t > 0.55)).toEqual([]);
});

test('onsets: a soft strum over a loud chord, and not the hiss of a noisy room', () => {
  const found = onsets(record(3, [{ id: 'C', at: 0.4 }, { id: 'G', at: 1.6, gain: 0.3 }]));
  expect(near(found, 1.6).length, `onsets at ${found.map((t) => t.toFixed(2)).join(', ')}`).toEqual(1);
  expect(found.filter((t) => t > 0.55 && (t < 1.6 || t > 1.75)), 'a ringing chord set one off').toEqual([]);

  const noisy = record(3, [{ id: 'Am', at: 0.4 }]);
  const rand = mulberry32(9);
  for (let i = 0; i < noisy.length; i++) noisy[i] += 0.006 * (2 * rand() - 1); // about −35 dB below the chord
  expect(onsets(noisy).filter((t) => t > 0.55)).toEqual([]);
});

// Where a sound is placed (locateOnset), against where it began.

const AMPS: Record<string, AmpOptions | null> = { clean: null, crunch: { drive: 2, cabHz: 4500 }, 'high gain': { drive: 10, cabHz: 4000 } };
const UP = [-1, -1, -1, 0, 0, 3]; // an up strum's three top strings
const one = (string: number, fret: number) => [0, 1, 2, 3, 4, 5].map((s) => (s === string ? fret : -1));
const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

/** Adds a picked strum of `frets` to `audio`, `at` seconds in, and leaves it ringing. */
function strike(audio: Float32Array, frets: number[], at: number, options: StrumOptions) {
  const from = Math.round(at * SR);
  const sound = strum(frets, { sampleRate: SR, offset: 0, length: audio.length - from, pick: 0.4, ...options });
  for (let i = 0; i < sound.length; i++) audio[from + i] += sound[i];
}

/** How far a sound that began at `began` seconds is placed from there, in ms (+ late, - early), in frames ending 40 and 80 ms after it. */
function placed(audio: Float32Array, began: number): number[] {
  return [0.04, 0.08].flatMap((tail) => {
    const end = Math.round((began + tail) * SR);
    const before = locateOnset(audio.subarray(end - WINDOW, end), SR);
    return before === null ? [] : [(tail - before) * 1000];
  });
}

test('placing: a note or a strum out of silence is placed where it begins, to half a millisecond, clean or through an amp', () => {
  for (const [tone, through] of Object.entries(AMPS)) {
    const errors: number[] = [];
    const sound = (frets: number[], strumMs: number, seed: number) => {
      const audio = new Float32Array(SR);
      strike(audio, frets, 0.5, { seed, strumMs });
      if (through) amp(audio, { sampleRate: SR, ...through });
      // A strum begins with its lowest string.
      errors.push(...placed(audio, 0.5 + (frets.findIndex((f) => f >= 0) * strumMs) / 1000));
    };
    for (let s = 0; s < 6; s++) for (const fret of [1, 5]) sound(one(s, fret), 0, 10 * s + fret);
    for (const strumMs of [0, 4, 10, 25]) for (const id of ['G', 'C', 'Em', 'D']) sound(chordOf(id).frets, strumMs, strumMs + 1);
    expect(errors.length, `${tone}: sounds placed`).toBe(2 * (12 + 16));
    expect(Math.max(...errors.map(Math.abs)), `${tone}: furthest a sound is placed from its start, ms`).toBeLessThan(0.5);
  }
});

test('placing: a note over a string still ringing, and an up strum over a ringing chord, are placed where they begin, not ahead', () => {
  for (const [tone, through] of Object.entries(AMPS)) {
    const errors: number[] = [];
    // An amp distorts the whole sound at once, what is still ringing included.
    const out = (audio: Float32Array) => (through ? amp(audio, { sampleRate: SR, ...through }) : audio);
    for (let s = 0; s < 6; s++) {
      for (const fret of [1, 5]) {
        const audio = new Float32Array(SR);
        strike(audio, one((s + 1) % 6, fret + 2), 0.25, { seed: 50 + s, strumMs: 0 });
        strike(audio, one(s, fret), 0.5, { seed: 10 * s + fret, strumMs: 0 });
        errors.push(...placed(out(audio), 0.5));
      }
    }
    for (const id of ['G', 'C', 'Em', 'D']) {
      const audio = new Float32Array(Math.round(1.2 * SR));
      strike(audio, chordOf(id).frets, 0.1, { seed: 1, strumMs: 10 });
      strike(audio, UP, 0.7, { seed: 11, strumMs: 10, level: 0.6 });
      errors.push(...placed(out(audio), 0.73)); // an up strum begins three strings in
    }
    const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
    console.info(`${tone}: over ringing strings, placed ${errors.length} of 32, mean ${mean.toFixed(1)} ms, median ${median(errors).toFixed(1)}, furthest ${Math.max(...errors.map(Math.abs)).toFixed(1)}`);
    expect(Math.abs(median(errors)), `${tone}: median, ms from the start`).toBeLessThan(1);
    expect(Math.abs(mean), `${tone}: mean, ms from the start`).toBeLessThan(2.5);
  }
});

test('placing: a strum over a ringing chord is placed on its first string, though the strings after it are louder', () => {
  for (const [tone, through] of Object.entries(AMPS)) {
    const errors: number[] = [];
    for (const [apart, seed] of [[10, 1], [10, 2], [25, 3], [25, 4]]) {
      const audio = new Float32Array(Math.round(1.2 * SR));
      strike(audio, chordOf('G').frets, 0.1, { seed, strumMs: 10 });
      // The top three strings, one by one: the first at half the level of the two after it.
      strike(audio, one(3, 0), 0.7, { seed: seed + 10, strumMs: 0, level: 0.5 });
      strike(audio, one(4, 0), 0.7 + apart / 1000, { seed: seed + 20, strumMs: 0 });
      strike(audio, one(5, 3), 0.7 + (2 * apart) / 1000, { seed: seed + 30, strumMs: 0 });
      if (through) amp(audio, { sampleRate: SR, ...through });
      errors.push(...placed(audio, 0.7));
    }
    console.info(`${tone}: a quiet first string, placed ${errors.length} of 8, ms from it: ${errors.map((e) => e.toFixed(1)).join(' ')}`);
    expect(errors.length, `${tone}: strums placed`).toBe(8);
    expect(Math.max(...errors.map(Math.abs)), `${tone}: furthest a strum is placed from its first string, ms`).toBeLessThan(2);
  }
});
