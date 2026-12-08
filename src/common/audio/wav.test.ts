import { expect, test } from 'vitest';
import { readWav, writeWav } from './wav.ts';

test('three channels of 32-bit floats come back from a WAV file as they went in, the quietest included', () => {
  const channels = [
    Float32Array.of(0.5, -0.25, 1e-9, 0),
    Float32Array.of(-1e-12, 3.5, -0.75, 1),
    Float32Array.of(0.1, 0.2, 0.3, -2),
  ];
  const file = writeWav({ sampleRate: 44100, channels });
  const back = readWav(file);
  expect(back.sampleRate).toBe(44100);
  expect(back.channels).toEqual(channels);

  // As any player reads it: IEEE floats (format 3), three channels, 32 bits.
  const view = new DataView(file);
  expect([view.getUint16(20, true), view.getUint16(22, true), view.getUint32(24, true), view.getUint16(34, true)]).toEqual([3, 3, 44100, 32]);
  expect(file.byteLength).toBe(58 + 4 * 3 * 4);
});

test('a WAV file read from a slice of a larger buffer, as Node reads files', () => {
  const file = new Uint8Array(writeWav({ sampleRate: 48000, channels: [Float32Array.of(0.25, -0.5)] }));
  const padded = new Uint8Array(file.length + 16);
  padded.set(file, 16);
  expect(readWav(padded.subarray(16)).channels).toEqual([Float32Array.of(0.25, -0.5)]);
});

test('a WAV file of 16-bit samples is refused', () => {
  const file = new Uint8Array(writeWav({ sampleRate: 48000, channels: [Float32Array.of(0)] }));
  new DataView(file.buffer).setUint16(20, 1, true); // PCM
  expect(() => readWav(file)).toThrow(/32-bit floats/);
});
