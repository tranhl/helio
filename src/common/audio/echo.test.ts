import { expect, test } from 'vitest';
import { delayed, EchoCanceller } from './echo.ts';
import { clickSound } from '../../rhythm/metronome.ts';
import { heardBack, roomPath, toneClick } from './testing/room.ts';
import { mulberry32, strum } from './testing/synth.ts';
import type { Played } from './testing/room.types.ts';
import type { Scene } from './echo.test.types.ts';

const SR = 48000;
const SIZE = 16384; // the listener's frame: ~0.34 s of audio, every 40 ms
const HOP = 1920;
const BEAT = 0.6;
const BEATS = 20; // played, after four counted in
const T0 = 0.5 + 4 * BEAT; // the first beat reaches the mic
const LEVEL = { app: 0.1 / 0.9, tone: 0.1 / 0.6 }; // the accent peaks at 0.1 at the mic: about as loud as the pick

const note = (string: number, fret: number, seconds: number, seed: number) => {
  const frets = [-1, -1, -1, -1, -1, -1];
  frets[string] = fret;
  return strum(frets, { sampleRate: SR, offset: 0, length: Math.round(seconds * SR), seed, pick: 0.4, strumMs: 0, noiseDb: -200 });
};

/**
 * Plays the scene and runs the canceller over it a frame at a time, as the listener does.
 * Returns how much of the click it took out as it arrived, in dB, from the first beat on (the
 * guitar plays a note on every click and one between), what it did, and how long after a click
 * is played it makes the mic's audio have it: by the first beat, and at the end.
 */
function run({ click = 'app', delay = 0.062, reported = 0.045, driftPpm = 0, movedShare = 0, loud = 1, noteOverFirst = false, stops = Infinity, silent = false, gapAt = Infinity }: Scene = {}) {
  const sounds = { accent: click === 'app' ? clickSound(true, SR) : toneClick(true), beat: click === 'app' ? clickSound(false, SR) : toneClick(false) };
  const length = Math.ceil((T0 + BEATS * BEAT + 0.5) * SR);
  const played: Played[] = [];
  // Played early by the delay, so each click reaches the mic with the note played to it.
  for (let beat = -4; beat < BEATS; beat++) played.push({ sound: beat % 4 === 0 ? sounds.accent : sounds.beat, at: Math.round((T0 + beat * BEAT - delay) * SR) / SR, level: LEVEL[click] });
  const echo = heardBack(
    played.filter((p) => p.at < stops).map((p) => ({ ...p, level: p.level * loud })),
    length,
    { delay, driftPpm, path: roomPath(), pathAfter: roomPath({ movedShare, movedBy: 5 }), moved: T0 - delay - BEAT / 2 },
  );
  const mic = new Float32Array(length);
  const hiss = mulberry32(14);
  for (let i = 0; i < length; i++) mic[i] = echo[i] + 10 ** (-65 / 20) * Math.sqrt(3) * (2 * hiss() - 1);
  const rand = mulberry32(3);
  const pluck = (at: number, seed: number) => {
    const sound = note(Math.floor(rand() * 6), 1 + Math.floor(rand() * 8), BEAT / 2 + 0.1, seed);
    const from = Math.round(at * SR);
    for (let i = 0; i < sound.length && from + i < length; i++) mic[from + i] += sound[i] * (i > (BEAT / 2) * SR ? Math.exp((-(i - (BEAT / 2) * SR) / SR) * 60) : 1);
  };
  if (!silent) for (let i = 0; i < 2 * BEATS; i++) pluck(T0 + (i * BEAT) / 2 + (2 * rand() - 1) * 0.01, 100 + i);
  if (noteOverFirst) pluck(T0 - 4 * BEAT + 0.004, 999);

  const canceller = new EchoCanceller(SR);
  canceller.latency = reported;
  for (const p of played) canceller.played(p.sound, p.at, p.level);
  let before = 0;
  let after = 0;
  let touched = 0;
  let byFirstBeat: number | null = null;
  const arrival = () => canceller.arrival([sounds.accent, sounds.beat]);
  for (let end = SIZE; end <= length; end += HOP) {
    if (end / SR < T0) byFirstBeat = arrival();
    const frame = mic.slice(end - SIZE, end);
    if (end / SR >= gapAt && (end - HOP) / SR < gapAt) canceller.reset();
    canceller.clean(frame, end);
    for (let i = SIZE - HOP; i < SIZE; i++) {
      const removed = mic[end - SIZE + i] - frame[i];
      if (removed !== 0) touched++;
      if (end / SR < T0) continue;
      before += echo[end - SIZE + i] ** 2;
      after += (echo[end - SIZE + i] - removed) ** 2;
    }
  }
  return { removedDb: 10 * Math.log10(before / after), touched, stats: canceller.stats, arrival: arrival(), byFirstBeat };
}

test('a sound shifted by part of a sample is the sound as it was between its samples', () => {
  const wave = (t: number) => Math.sin(2 * Math.PI * 7000 * t) * Math.exp(-(((t - 0.005) / 0.002) ** 2));
  const samples = Float32Array.from({ length: 480 }, (_, i) => wave(i / SR));
  for (const by of [0.25, -0.4, 0.9]) {
    const shifted = delayed(samples, by);
    const worst = Math.max(...Array.from(shifted, (v, i) => Math.abs(v - wave((i - by) / SR))));
    expect(worst, `shifted by ${by} of a sample`).toBeLessThan(0.002);
  }
});

test("the app's click, heard back through the speakers, is learned over the count-in and taken out from under the guitar, louder or not", () => {
  const rows = [1, 3].map((loud) => ({ loud, ...run({ loud }) }));
  console.info(rows.map((r) => `the app's click ×${r.loud}: ${r.removedDb.toFixed(1)} dB taken out; learned from ${r.stats.learned} hearings`).join('\n'));
  expect(rows[0].stats.learned, 'learned from the four count-in clicks, and never from one with the guitar over it').toBe(4);
  expect(rows[0].removedDb, 'as loud as the pick').toBeGreaterThan(16);
  expect(rows[1].removedDb, 'three times as loud').toBeGreaterThan(23);
});

test('a pure tone, as the sound cues are, is taken out too', () => {
  const tone = run({ click: 'tone' });
  console.info(`a pure tone: ${tone.removedDb.toFixed(1)} dB taken out; learned from ${tone.stats.learned} hearings`);
  expect(tone.stats.learned).toBe(4);
  expect(tone.removedDb).toBeGreaterThan(20);
});

test('it is found whatever the delay, with the browser saying what it is or not', () => {
  for (const [delay, reported] of [[0.062, null], [0.02, 0.02], [0.14, 0.09]] as const) {
    const { removedDb } = run({ delay, reported });
    console.info(`${delay * 1000} ms late, reported as ${reported}: ${removedDb.toFixed(1)} dB taken out`);
    expect(removedDb, `${delay * 1000} ms late, reported as ${reported}`).toBeGreaterThan(16);
  }
});

test('the delay is followed as it drifts, when the speakers and the mic keep their own clocks', () => {
  const rows = [20, 100].map((driftPpm) => ({ driftPpm, ...run({ driftPpm }) }));
  console.info(rows.map((r) => `drifting ${r.driftPpm} ppm: ${r.removedDb.toFixed(1)} dB taken out`).join('\n'));
  expect(rows[0].removedDb, '20 parts per million').toBeGreaterThan(16);
  expect(rows[1].removedDb, '100 parts per million').toBeGreaterThan(17);
  const tone = run({ click: 'tone', driftPpm: 100 });
  console.info(`a pure tone, drifting 100 ppm: ${tone.removedDb.toFixed(1)} dB taken out`);
  expect(tone.removedDb, 'a pure tone, 100 parts per million').toBeGreaterThan(20);
});

test('what stays the same is still taken out when the player moves and some of the room changes', () => {
  const moved = run({ movedShare: 0.4 });
  console.info(`40% of the reflections moved: ${moved.removedDb.toFixed(1)} dB taken out`);
  expect(moved.removedDb).toBeGreaterThan(13);
});

test('when a click reaches the microphone is measured by the first beat, to a tenth of a millisecond, whatever the browser reports', () => {
  const rows = ([[0.062, 0.045], [0.02, 0.02], [0.14, 0.09], [0.089, 0.031], [0.062, null]] as const).map(([delay, reported]) => ({ delay, reported, ...run({ delay, reported }) }));
  console.info(rows.map((r) => `a click ${r.delay * 1000} ms late, reported as ${r.reported}: measured ${((r.byFirstBeat ?? NaN) * 1000).toFixed(2)} ms by the first beat, ${((r.arrival ?? NaN) * 1000).toFixed(2)} ms at the end`).join('\n'));
  for (const r of rows) {
    expect(Math.abs((r.byFirstBeat ?? NaN) - r.delay) * 1000, `${r.delay * 1000} ms late, by the first beat: how far out, ms`).toBeLessThan(0.1);
    expect(Math.abs((r.arrival ?? NaN) - r.delay) * 1000, `${r.delay * 1000} ms late, under the guitar: how far out, ms`).toBeLessThan(0.1);
  }
  // With the clocks drifting apart the delay grows through the run, and the measure follows it.
  const drifting = run({ driftPpm: 100 });
  const grown = 0.062 + 100e-6 * (T0 + (BEATS - 1) * BEAT);
  console.info(`drifting 100 ppm: measured ${((drifting.arrival ?? NaN) * 1000).toFixed(2)} ms at the end, where it is ${(grown * 1000).toFixed(2)} ms`);
  expect(Math.abs((drifting.arrival ?? NaN) - grown) * 1000, 'drifting 100 ppm: how far out at the end, ms').toBeLessThan(0.3);
  expect(run({ loud: 0 }).arrival, 'with headphones on').toBeNull();
  expect(run({ noteOverFirst: true }).byFirstBeat, 'a note over the first click: the other click still measures it').not.toBeNull();
});

test('with headphones on nothing comes back, nothing is learned, and the audio is left as it was', () => {
  const headphones = run({ loud: 0 });
  expect(headphones.stats.learned).toBe(0);
  expect(headphones.touched, 'samples changed').toBe(0);
  expect(run({ click: 'tone', loud: 0 }).touched, 'samples changed, with a pure tone').toBe(0);
});

test('a click with a note over it in the count-in is not learned from, and nothing is made worse', () => {
  const over = run({ noteOverFirst: true });
  expect(over.stats.learned, 'the three clean clicks').toBe(3);
  console.info(`a note over the first click: ${over.removedDb.toFixed(1)} dB taken out`);
  expect(over.removedDb, 'the other click is still taken out').toBeGreaterThan(1);
});

test('an echo that stops coming back is forgotten, and the audio then left alone', () => {
  // No guitar: the quiet shows at once that the click expected isn't there.
  const stopped = run({ silent: true, stops: T0 + 4 * BEAT });
  expect(stopped.stats.missing, 'echoes forgotten').toBe(2);
  const all = run({ silent: true });
  expect(stopped.touched, 'samples changed').toBeLessThan(all.touched * 0.75);
});

test('after a gap in the audio the echoes are learned afresh, from the clicks already on their way', () => {
  const gap = run({ silent: true, gapAt: T0 + 4 * BEAT + 0.1 });
  const none = run({ silent: true });
  console.info(`a gap a few beats in: ${gap.removedDb.toFixed(1)} dB taken out, ${none.removedDb.toFixed(1)} dB without one`);
  expect(gap.stats.missing, 'echoes taken as gone').toBe(0);
  expect(gap.touched, 'samples changed: all but the two clicks learned from again').toBeGreaterThan(none.touched * 0.8);
  expect(gap.removedDb).toBeGreaterThan(8);
});
