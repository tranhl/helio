import { expect, test } from 'vitest';
import { offsetInUse, reportedLatency, RunLatency } from './latency.ts';

const NONE = { set: null, measured: null };

test('latency: the browser’s figure is its output latency, or its base latency, plus the microphone’s', () => {
  expect(reportedLatency({ outputLatency: 0.028, baseLatency: 0.01 }, 0.003)).toBeCloseTo(0.031, 9);
  expect(reportedLatency({ outputLatency: 0, baseLatency: 0.01 }, 0.02), 'a browser that reports no output latency').toBeCloseTo(0.03, 9);
});

test('latency: the offset in use is the player’s, or else the last one measured, or else none', () => {
  expect(offsetInUse(NONE)).toBe(0);
  expect(offsetInUse({ set: null, measured: 0.058 })).toBe(0.058);
  expect(offsetInUse({ set: 0.04, measured: 0.058 })).toBe(0.04);
  expect(offsetInUse({ set: 0, measured: 0.058 }), 'set to nothing is still set').toBe(0);
});

test('latency: a run starts on the browser’s figure and is put right once the click is heard back', () => {
  let measured: number | null = null;
  const latency = new RunLatency(0.031, NONE, () => measured);
  expect(latency.seconds).toBeCloseTo(0.031, 9);
  expect(latency.read(), 'nothing measured yet: nothing moves').toBe(0);
  expect(latency.found).toBeNull();

  measured = 0.089;
  expect(latency.read(), 'the click heard back: the times taken so far were this much late').toBeCloseTo(0.058, 9);
  expect(latency.seconds).toBe(0.089);
  expect(latency.found, 'the offset to keep').toBe(0.058);

  // The delay drifting, hearing by hearing, is followed, and the times already taken stay where they are.
  measured = 0.0895;
  expect(latency.read(), 'half a millisecond of drift').toBe(0);
  expect(latency.seconds).toBe(0.0895);

  // A measure that jumps was wrong before: the times taken move with it.
  measured = 0.062;
  expect(latency.read(), 'a jump').toBeCloseTo(-0.0275, 9);

  // The click lost (headphones plugged in mid-run): the last measure stands.
  measured = null;
  expect(latency.read()).toBe(0);
  expect(latency.seconds).toBe(0.062);
  expect(latency.found).toBe(0.031);
});

test('latency: a run starts on the last offset measured, and one that begins with the click already heard is on the measure from its first frame', () => {
  const stale = new RunLatency(0.031, { set: null, measured: 0.05 }, () => null);
  expect(stale.seconds, 'no click yet: the last measure').toBeCloseTo(0.081, 9);
  expect(stale.found, 'nothing measured by this run').toBeNull();
  const heard = new RunLatency(0.031, { set: null, measured: 0.05 }, () => 0.089);
  expect(heard.seconds).toBe(0.089);
  expect(heard.read()).toBe(0);
});

test('latency: an offset the player set is kept to, whatever the click says', () => {
  const latency = new RunLatency(0.031, { set: 0.04, measured: 0.058 }, () => 0.089);
  expect(latency.seconds).toBeCloseTo(0.071, 9);
  expect(latency.read(), 'nothing is measured').toBe(0);
  expect(latency.seconds).toBeCloseTo(0.071, 9);
  expect(latency.found).toBeNull();
});
