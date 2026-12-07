import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { countdownAt } from '../countdown.ts';

/**
 * A page on a fake clock: the audio clock runs 1 s behind performance.now(), the output hears
 * each sample 32 ms after it's played, and the audio clock and the output's timestamp move on
 * only every 2.9 ms (one buffer), as measured on a Mac.
 */
const LATENCY = 0.032;
const BUFFER = 2.9; // ms
let clock = 0; // performance.now(), ms
let stamped = true; // whether the output has reported a timestamp yet
let state: AudioContextState = 'running';
let frameRequest: FrameRequestCallback | null = null;

const buffered = () => Math.floor(clock / BUFFER) * BUFFER;
const ctx = {
  get state() {
    return state;
  },
  outputLatency: LATENCY,
  baseLatency: 0.006,
  get currentTime() {
    return buffered() / 1000 - 1;
  },
  getOutputTimestamp: () => (stamped ? { contextTime: buffered() / 1000 - 1 - LATENCY, performanceTime: buffered() } : { contextTime: 0, performanceTime: 0 }),
};
vi.mock('./audio.svelte.ts', () => ({ audioContext: () => ctx }));

beforeEach(() => {
  vi.resetModules(); // a fresh loop, measuring the refresh rate afresh
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => ((frameRequest = callback), 1));
  vi.stubGlobal('cancelAnimationFrame', () => (frameRequest = null));
  clock = 0;
  stamped = true;
  state = 'running';
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** When (performance.now(), ms) the sample played at audio-clock time `t` is heard. */
const heardAtMs = (t: number) => (t + 1 + LATENCY) * 1000;

/**
 * A count-in of four clicks, 0.5 s apart from 1 s into the audio clock, drawn on a screen
 * refreshing every `refresh` ms: for each click, how far (ms) from when it's heard the frame
 * first showing its number reaches the screen (a frame drawn at its start time reaches the
 * screen one refresh later).
 */
async function countIn(refresh: number): Promise<number[]> {
  const { eachFrame } = await import('./sync.ts');
  const t0 = 3; // the first beat, audio clock: clicks at 1, 1.5, 2 and 2.5
  const shown: { count: number | null; onScreen: number }[] = [];
  let frameTime = 0;
  const stop = eachFrame((heard) => shown.push({ count: heard === null ? null : (countdownAt(heard - t0, 0.5, 4)?.count ?? null), onScreen: frameTime + refresh }));
  for (frameTime = 1500; frameTime < heardAtMs(t0) + 100; frameTime += refresh) {
    clock = frameTime + 0.7; // the frame's callback runs just after its start
    frameRequest?.(frameTime);
  }
  stop();
  return [4, 3, 2, 1].map((count, i) => shown.find((frame) => frame.count === count)!.onScreen - heardAtMs(1 + i * 0.5));
}

test('a count-in drawn each frame shows each click on the refresh nearest when it is heard, 120 Hz or 60 Hz', async () => {
  for (const refresh of [1000 / 120, 1000 / 60]) {
    vi.resetModules();
    const offsets = await countIn(refresh);
    for (const offset of offsets) expect(Math.abs(offset), `at ${Math.round(1000 / refresh)} Hz: ${offsets.map(Math.round)} ms`).toBeLessThanOrEqual(refresh / 2 + 0.01);
  }
});

test('before the output reports when it plays, the latency it states is gone by, to within a buffer', async () => {
  stamped = false;
  const refresh = 1000 / 60;
  const offsets = await countIn(refresh);
  for (const offset of offsets) expect(Math.abs(offset), `${offsets.map(Math.round)} ms`).toBeLessThanOrEqual(refresh / 2 + BUFFER);
});

test('while the audio is paused, what is drawn waits with it', async () => {
  const { eachFrame } = await import('./sync.ts');
  const heard: (number | null)[] = [];
  const stop = eachFrame((time) => heard.push(time));
  clock = 2000;
  state = 'suspended';
  for (let frameTime = 2000; frameTime < 2100; frameTime += 1000 / 60) frameRequest?.(frameTime);
  stop();
  expect(new Set(heard).size, 'the same sound, frame after frame').toBe(1);
});

test('the loop runs while anything draws, and stops once nothing does', async () => {
  const { eachFrame } = await import('./sync.ts');
  const stopOne = eachFrame(() => {});
  const stopTwo = eachFrame(() => {});
  stopOne();
  expect(frameRequest).not.toBeNull();
  stopTwo();
  expect(frameRequest).toBeNull();
});
