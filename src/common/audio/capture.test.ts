import { expect, test } from 'vitest';
import { EchoCapture, fromBase64, tally, toBase64 } from './capture.ts';
import { EchoCanceller } from './echo.ts';
import { clickSound } from '../../rhythm/metronome.ts';
import { mulberry32 } from './testing/synth.ts';

const SR = 8000;
const SIZE = 1024; // a frame
const BLOCK = 128; // the audio moves on in blocks this long

/** Gives the capture frames of `signal` ending at each of `ends`, each cleaned to half as loud. */
function feed(capture: EchoCapture, signal: Float32Array, ends: number[]) {
  for (const end of ends) {
    const frame = signal.slice(end - SIZE, end);
    capture.given(frame, end, 0.05);
    capture.cleaned(frame.map((v) => v / 2), end);
  }
}

const noise = (length: number) => {
  const rand = mulberry32(5);
  return Float32Array.from({ length }, () => 2 * rand() - 1);
};

test('overlapping frames are stitched into the audio heard, and the audio between two frames too far apart is silence, noted', () => {
  const signal = noise(SR * 3);
  const rand = mulberry32(9);
  const ends: number[] = [];
  for (let end = SIZE; end < SR; end += BLOCK * (2 + Math.floor(rand() * 4))) ends.push(end);
  const before = ends.at(-1)!;
  const after = before + SIZE + 600; // 600 samples never given
  for (let end = after; end <= 2 * SR; end += 3 * BLOCK) ends.push(end);
  const capture = new EchoCapture(SR);
  feed(capture, signal, ends);

  const { layout, channels } = capture.take();
  const last = ends.at(-1)!;
  expect(layout.start).toBe(0);
  expect(layout.length).toBe(last);
  expect(layout.gaps).toEqual([{ at: before, samples: 600 }]);
  const expected = signal.slice(0, last);
  expected.fill(0, before, before + 600);
  expect(channels[0]).toEqual(expected);
  expect(channels[1]).toEqual(expected.map((v) => v / 2));
  expect(capture.log.filter((entry) => entry.kind === 'gap')).toMatchObject([{ seconds: 600 / SR }]);

  const cadence = capture.cadence;
  expect(cadence.frames).toBe(ends.length);
  expect(cadence.gaps).toBe(1);
  expect(cadence.longestInterval).toBe((SIZE + 600) / SR);
  expect(cadence.meanInterval).toBeCloseTo((last - SIZE) / (ends.length - 1) / SR, 12);
  expect(cadence.frameLength).toBe(SIZE / SR);
});

test('frames a browser changed a little in the reading are counted as changed, not as slipped, and still cut from the audio heard', () => {
  const signal = noise(SR * 2);
  const off = mulberry32(3);
  const capture = new EchoCapture(SR);
  const ends: number[] = [];
  for (let end = SIZE; end <= SR; end += 2 * BLOCK) ends.push(end);
  // Each reading of the same audio differs by parts in a hundred thousand.
  for (const end of ends) capture.given(signal.slice(end - SIZE, end).map((v) => v * (1 + (2 * off() - 1) * 1e-5)), end, 0.05);

  const cadence = capture.cadence;
  expect(cadence.slipped).toBe(0);
  expect(cadence.changed, 'every frame but the first').toBe(ends.length - 1);
  expect(cadence.changedBy).toBeGreaterThan(0);
  expect(cadence.changedBy, 'a share of the audio’s energy').toBeLessThan(1e-9);
  expect(capture.log.filter((entry) => entry.kind === 'changed'), 'noted once, at the first of them').toHaveLength(1);
  expect(capture.log.some((entry) => entry.kind === 'slipped')).toBe(false);
  const frames = capture.take().layout.inputs.filter((input) => input.kind === 'frame');
  expect(frames.some((frame) => 'samples' in frame), 'no frame is kept whole').toBe(false);
});

test('only the last of the audio is kept, and a capture missing its first frames says so', () => {
  const signal = noise(SR * 3);
  const capture = new EchoCapture(SR, { seconds: 1 });
  const ends: number[] = [];
  for (let end = SIZE; end <= 3 * SR; end += 2 * BLOCK) ends.push(end);
  feed(capture, signal, ends);
  const { layout, channels } = capture.take();
  const last = ends.at(-1)!;
  expect(layout.start).toBe(last - SR);
  expect(channels[0]).toEqual(signal.slice(last - SR, last));
  expect(layout.complete).toBe(false);
  const frames = layout.inputs.filter((input) => input.kind === 'frame');
  expect(frames.every((frame) => frame.end - frame.length >= layout.start), 'every frame kept is all in the audio kept').toBe(true);
  expect(frames.at(-1)).toEqual({ kind: 'frame', end: last, length: SIZE, latency: 0.05 });
});

test('the app’s sounds are placed where they were played, cut short where called off, and left out if called off first', () => {
  const capture = new EchoCapture(SR);
  feed(capture, new Float32Array(16 * SIZE), Array.from({ length: 16 }, (_, i) => (i + 1) * SIZE));
  const sound = Float32Array.from({ length: 400 }, (_, i) => 1 - i / 400);
  capture.event({ kind: 'played', dry: sound, at: 0.1, level: 0.5 });
  capture.event({ kind: 'played', dry: sound, at: 0.5, level: 1 });
  capture.event({ kind: 'calledOff', dry: sound, at: 0.5, now: 0.52 });
  capture.event({ kind: 'played', dry: sound, at: 0.9, level: 1 });
  capture.event({ kind: 'calledOff', dry: sound, at: 0.9, now: 0.8 });
  const played = capture.take().channels[2];
  const expected = new Float32Array(16 * SIZE);
  sound.forEach((v, i) => (expected[800 + i] = 0.5 * v));
  sound.subarray(0, 160).forEach((v, i) => (expected[4000 + i] = v));
  expect(played).toEqual(expected);
});

test('a sound kept for a replay comes back sample for sample', () => {
  const click = clickSound(true, 48000);
  expect(fromBase64(toBase64(click))).toEqual(click);
});

test('the log keeps the last entries, each sound by name, on the audio clock', () => {
  const capture = new EchoCapture(SR, { entries: 3, name: (dry) => (dry.length === 10 ? 'ten' : null), clock: () => 7 });
  const ten = new Float32Array(10);
  const other = new Float32Array(20);
  capture.event({ kind: 'played', dry: ten, at: 1, level: 1 });
  capture.event({ kind: 'played', dry: other, at: 2, level: 1 });
  capture.note({ kind: 'mic', listening: true, label: 'Built-in' });
  capture.event({ kind: 'reset' });
  expect(capture.log).toEqual([
    { t: 7, kind: 'played', sound: 'sound 2', at: 2, level: 1 },
    { t: 7, kind: 'mic', listening: true, label: 'Built-in' },
    { t: 7, kind: 'reset' },
  ]);
  expect(capture.nameOf(ten)).toBe('ten');
});

test("a click that never comes back is searched for, click after click, and each search's numbers are in the log", () => {
  const sr = 48000;
  const canceller = new EchoCanceller(sr);
  canceller.latency = 0.045;
  const capture = new EchoCapture(sr, { name: () => 'click' });
  canceller.watch = capture;
  const click = clickSound(false, sr);
  for (let beat = 0; beat < 4; beat++) canceller.played(click, 0.5 + beat * 0.5, 0.2);
  const hiss = mulberry32(2);
  const room = Float32Array.from({ length: 3 * sr }, () => 1e-4 * (2 * hiss() - 1));
  for (let end = 16384; end <= room.length; end += 1920) canceller.clean(room.slice(end - 16384, end), end);

  const searches = capture.log.filter((entry) => entry.kind === 'searched');
  expect(searches.map((s) => s.at)).toEqual([0.5, 1, 1.5, 2]);
  for (const { search } of searches) {
    expect(search.found).toBe(false);
    expect(search.explained).toBeLessThan(search.needed);
    expect(search.window[0]).toBeCloseTo(0.015, 6);
    expect(search.window[1]).toBeCloseTo(0.165, 6);
  }
  expect(tally(capture.log)).toMatchObject([{ sound: 'click', played: 4, searched: 4, found: 0, heard: 0, needed: 0.35 }]);
});

test('a click whose frames came too late to search it is noted as late, beside the gap they left', () => {
  const sr = 48000;
  const canceller = new EchoCanceller(sr);
  canceller.latency = 0.045;
  const capture = new EchoCapture(sr);
  canceller.watch = capture;
  canceller.played(clickSound(false, sr), 1, 0.2);
  const room = new Float32Array(2 * sr);
  // Frames every 40 ms to 1.1 s, then none until 1.6 s: by then where the click may start (from 1.015 s) has left the frame.
  const ends: number[] = [];
  for (let end = 16384; end <= 1.1 * sr; end += 1920) ends.push(end);
  ends.push(1.6 * sr);
  for (const end of ends) canceller.clean(room.slice(end - 16384, end), end);
  expect(capture.log.filter((entry) => entry.kind === 'late' || entry.kind === 'gap').map((entry) => entry.kind)).toEqual(['gap', 'late']);
  expect(capture.cadence.gaps).toBe(1);
});
