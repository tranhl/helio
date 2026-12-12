import { expect, test } from 'vitest';
import { clickSound, Metronome } from './metronome.ts';
import { cueLevel, cueSound } from '../common/audio/cues.ts';
import { loudness } from '../common/audio/testing/loudness.ts';
import type { CueKind } from '../common/audio/cues.types.ts';

const SR = 48000;
const KINDS: CueKind[] = ['tick', 'success', 'miss'];
const peak = (sound: Float32Array) => sound.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

test('the click: both clicks peak where the loudest cue does, short of what the speakers take', () => {
  const loudest = Math.max(...KINDS.map((kind) => peak(cueSound(kind, SR))));
  for (const accent of [true, false]) {
    for (const sampleRate of [44100, SR]) expect(peak(clickSound(accent, sampleRate)), `${accent ? 'the first beat' : 'the others'} at ${sampleRate} Hz`).toBeCloseTo(loudest, 5);
  }
  expect(loudest).toBeLessThan(1);
});

test('the click is played at the cues’ level, so the volume slider moves the two together', () => {
  const levels: number[] = [];
  const metronome = new Metronome(SR, (_sound, level) => {
    levels.push(level);
    return () => {};
  });
  for (const volume of [0, 0.3, 0.6, 1]) {
    levels.length = 0;
    metronome.schedule([{ time: 1, accent: true }, { time: 1.5, accent: false }], volume);
    expect(levels, `the slider at ${volume}`).toEqual([cueLevel(volume), cueLevel(volume)]);
  }
});

test('the click: by BS.1770 it is 10 to 11 dB quieter than the countdown’s tick, as loud as a sound that short goes', () => {
  const tick = loudness(cueSound('tick', SR));
  const [accent, beat] = [true, false].map((first) => loudness(clickSound(first, SR)) - tick);
  console.info(`against the countdown's tick: the first beat's click ${accent.toFixed(1)} dB, the others' ${beat.toFixed(1)} dB`);
  expect(accent, 'the first beat’s click').toBeGreaterThan(-10.5);
  expect(beat, 'the others’').toBeGreaterThan(-11.5);
  expect(accent, 'no louder than a cue: it rings for 6 ms, where the tick is held for 30').toBeLessThan(-9);
  expect(accent - beat, 'the first beat’s is the louder, a little').toBeGreaterThan(0.5);
  expect(accent - beat).toBeLessThan(3);
});
