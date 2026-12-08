import { expect, test } from 'vitest';
import { samplesOn } from './listener.ts';
import { mulberry32 } from './testing/synth.ts';

const SIZE = 16384; // the listener's frame
const rand = mulberry32(5);
const audio = Float32Array.from({ length: 40000 }, () => 2 * rand() - 1);
/** The frame that ends `end` samples in, and the last of one, as the listener keeps it. */
const frame = (end: number) => audio.slice(end - SIZE, end);
const last = (end: number) => audio.slice(end - 64, end);

test('frames are counted on by the audio they share, whatever the clock says', () => {
  expect(samplesOn(last(20000), frame(21920), 1920), 'as the clock has it').toBe(1920);
  expect(samplesOn(last(20000), frame(21920), 1920 + 128), 'the clock a block ahead').toBe(1920);
  expect(samplesOn(last(20000), frame(21920), 1920 - 256), 'the clock two blocks behind').toBe(1920);
  expect(samplesOn(last(20000), frame(20000), 128), 'no new audio').toBe(0);
});

test('a frame that shares nothing with the last is not counted on: some audio was missed', () => {
  expect(samplesOn(last(20000), frame(20000 + SIZE), SIZE)).toBeNull();
  expect(samplesOn(last(20000), frame(26000), 1920), 'further on than is looked').toBeNull();
});

test('in silence nothing tells samples apart, and the clock is taken', () => {
  expect(samplesOn(new Float32Array(64), new Float32Array(SIZE), 1920)).toBe(1920);
});

/** A frame as a browser that changes the audio a little on each reading hands it back: every sample off by up to one part in `part`. */
const changed = (samples: Float32Array, part = 1000) => {
  const off = mulberry32(samples.length);
  return samples.map((v) => v * (1 + (2 * off() - 1) / part));
};

test('audio a browser changes a little each time it is read is counted on by where it is closest', () => {
  expect(samplesOn(changed(last(20000)), changed(frame(21920)), 1920), 'as the clock has it').toBe(1920);
  expect(samplesOn(changed(last(20000)), changed(frame(21920)), 1920 + 128), 'the clock a block ahead').toBe(1920);
  expect(samplesOn(changed(last(20000)), changed(frame(21920)), 1920 - 256), 'the clock two blocks behind').toBe(1920);
  expect(samplesOn(changed(last(20000)), changed(frame(20000)), 128), 'no new audio').toBe(0);
});

test('a held note, changed on each reading, is still counted on by the audio and not by its own repeats', () => {
  // A note that repeats every 100 samples, far louder than the hiss under it: a repeat nearer the clock is nearly as close.
  const held = audio.map((v, i) => 0.001 * v + Math.sin((2 * Math.PI * i) / 100) + 0.5 * Math.sin((2 * Math.PI * i) / 25));
  const lastOf = (end: number) => changed(held.slice(end - 64, end), 100000);
  const frameOf = (end: number) => changed(held.slice(end - SIZE, end), 100000);
  expect(samplesOn(lastOf(20000), frameOf(21920), 1920)).toBe(1920);
  expect(samplesOn(lastOf(20000), frameOf(21920), 1920 + 128), 'the clock a block ahead').toBe(1920);
  expect(samplesOn(lastOf(20000), frameOf(21920), 1920 - 384), 'the clock three blocks behind').toBe(1920);
});

test('changed audio that shares nothing with the last is still not counted on', () => {
  expect(samplesOn(changed(last(20000)), changed(frame(20000 + SIZE)), SIZE)).toBeNull();
  expect(samplesOn(changed(last(20000)), changed(frame(26000)), 1920), 'further on than is looked').toBeNull();
  expect(samplesOn(changed(last(20000)), changed(frame(21920)), 1920 + 100), 'not a whole number of blocks from the clock').toBeNull();
});
