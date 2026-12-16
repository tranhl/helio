/** Runs the listener's analysis over a recording, frame by frame as the app does: every 40 ms, over the last 16384 samples. */
import { magnitudeSpectrum } from '../fft.ts';
import { analyseSpectrum, bandLevelDb } from '../chroma.ts';
import { OnsetDetector } from '../listener.ts';
import type { RecordedFrame } from './frames.types.ts';

const SIZE = 16384;
const HOP = 0.04;

/** Quiet before the recording starts is heard too, as before a first strum. */
export function* framesOf(audio: Float32Array, sampleRate: number): Generator<RecordedFrame> {
  const onsets = new OnsetDetector(sampleRate);
  const span = SIZE / sampleRate;
  for (let end = HOP; end * sampleRate <= audio.length; end += HOP) {
    const to = Math.round(end * sampleRate);
    const samples = new Float32Array(SIZE);
    samples.set(audio.subarray(Math.max(0, to - SIZE), to), Math.max(0, SIZE - to));
    const mag = magnitudeSpectrum(samples);
    const levelDb = bandLevelDb(mag, sampleRate);
    const voiced = levelDb > -50;
    const heard = voiced ? analyseSpectrum(mag, sampleRate) : null;
    const { chroma = null, notes = null, partials = null } = heard ?? {};
    const onset = onsets.detect(samples, end, voiced);
    yield { end, time: end - span / 2, span, levelDb, voiced: chroma !== null, onset, chroma, notes, partials, buzzDb: null, buzzTime: end, samples };
  }
}
