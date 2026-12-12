import { expect, test } from 'vitest';
import { cueLevel, cueSound } from './cues.ts';
import type { CueKind } from './cues.types.ts';

const db = (ratio: number) => 20 * Math.log10(ratio);
const KINDS: CueKind[] = ['tick', 'success', 'miss'];

test('cues: a cue is played 12 dB over the volume slider’s curve, up to its loudest two thirds of the way up', () => {
  for (const volume of [0.05, 0.2, 0.4, 0.6]) expect(db(cueLevel(volume) / volume ** 3), `at ${volume} of the slider`).toBeCloseTo(12, 5);
  expect(cueLevel(0), 'muted').toBe(0);
  const steps = Array.from({ length: 21 }, (_, i) => cueLevel(i / 20)); // the slider's own steps
  expect(steps.every((level, i) => i === 0 || level >= steps[i - 1]), 'never quieter further up the slider').toBe(true);
  expect(steps.findIndex((level) => level === 1) / 20, 'where on the slider it is first at its loudest').toBe(0.65);
  expect(Math.max(...steps), 'no louder than that at the top').toBe(1);
});

test('cues: at its loudest a cue peaks just short of the most the speakers take', () => {
  for (const kind of KINDS) {
    const peak = cueSound(kind, 48000).reduce((most, v) => Math.max(most, Math.abs(v)), 0);
    expect(peak, `${kind}: it doesn't clip`).toBeLessThan(1);
    expect(peak, `${kind}: it uses what there is`).toBeGreaterThan(0.7);
  }
});
