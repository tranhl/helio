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
