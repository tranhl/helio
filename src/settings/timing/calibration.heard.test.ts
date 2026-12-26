import { expect, test } from 'vitest';
import { bandLevelDb } from '../../common/audio/chroma.ts';
import { magnitudeSpectrum } from '../../common/audio/fft.ts';
import { ONSET_THRESHOLD } from '../../common/audio/listener.ts';
import { mulberry32, strum } from '../../common/audio/testing/synth.ts';
import { NoteTimer, PITCH_READY, planRun } from '../../today/timing.ts';
import { CALIBRATION_BPM, offsetFromPicks } from './calibration.ts';

const SR = 44100;
const SIZE = 16384; // the samples of a frame, and the seconds between frames, as the microphone gives them
const HOP = 0.04;
const BEAT = 60 / CALIBRATION_BPM;
const CLICKS = 16;
const LATE = 0.044; // seconds after its click that a pick lands, by the latency the browser reports

const median = (values: number[]): number => values.toSorted((a, b) => a - b)[values.length >> 1];

/**
 * A calibration played with headphones on, as the timer hears it: a note picked on every click,
 * give or take 8 ms, by a player who sets the pick on the string 80 to 180 ms ahead of each
 * note. That stops the note before and makes a small sound of its own.
 */
function heardWithThePickSetDown() {
  const rand = mulberry32(977);
  const t0 = 0.5;
  const audio = new Float32Array(Math.ceil((t0 + (CLICKS + 1) * BEAT) * SR));
  const picked = Array.from({ length: CLICKS }, (_, click) => click * BEAT + LATE + (2 * rand() - 1) * 0.008);
  const setDown = picked.map((at) => at - 0.08 - rand() * 0.1);
  picked.forEach((at, click) => {
    const seconds = (setDown[click + 1] ?? at + 0.6) - at;
    const note = strum([0, -1, -1, -1, -1, -1], { sampleRate: SR, offset: 0, length: Math.round((seconds + 0.1) * SR), seed: 300 + click, pick: 0.4, strumMs: 0 });
    const from = Math.round((t0 + at) * SR);
    for (let i = 0; i < note.length && from + i < audio.length; i++) audio[from + i] += note[i] * (i / SR > seconds ? Math.exp(-(i / SR - seconds) * 400) : 1);
    // The pick meeting the string: 4 ms of noise, dying away.
    const down = Math.round((t0 + setDown[click]) * SR);
    for (let i = 0; i < 0.004 * SR; i++) audio[down + i] += 0.075 * (2 * rand() - 1) * Math.exp(-i / (0.001 * SR));
  });
  const plan = planRun(Array.from({ length: CLICKS }, () => ({ string: 0, fret: 0 })), { bpm: CALIBRATION_BPM, perBeat: 1 });
  const timer = new NoteTimer(plan, SR, { threshold: ONSET_THRESHOLD.acoustic, gateDb: -50 });
  for (let now = SIZE / SR; now - t0 < CLICKS * BEAT + PITCH_READY; now += HOP) {
    const end = Math.round(now * SR);
    const frame = audio.slice(end - SIZE, end);
    timer.hear(frame, now - t0, bandLevelDb(magnitudeSpectrum(frame), SR) > -50);
  }
  const isPick = (at: number) => picked.some((pick) => Math.abs(pick - at) < 0.012);
  return { heard: timer.heard, notes: timer.heard.filter((sound) => isPick(sound.at)), others: timer.heard.filter((sound) => !isPick(sound.at)) };
}

test('calibration: a player who sets the pick on the string ahead of each note is timed by the notes, which the timer hears louder', () => {
  const { heard, notes, others } = heardWithThePickSetDown();
  const byNotes = offsetFromPicks(heard, BEAT) ?? NaN;
  // The rule before: every sound as loud as the next, so the first in a beat is its pick.
  const byFirst = offsetFromPicks(heard.map((sound) => ({ ...sound, level: 1 })), BEAT) ?? NaN;
  const under = 20 * Math.log10(median(notes.map((sound) => sound.level)) / median(others.map((sound) => sound.level)));
  console.info(
    `calibration, the pick set down ahead of each of ${CLICKS} notes: ${notes.length} notes and ${others.length} other sounds heard, those ${under.toFixed(0)} dB under the notes; ` +
      `offset ${Math.round(byNotes * 1000)} ms by the loudest sound, ${Math.round(byFirst * 1000)} ms by the first, picked at ${LATE * 1000} ms`,
  );
  expect(notes.length, 'notes heard').toBe(CLICKS);
  expect(others.length, 'times the pick set down was heard as a sound of its own').toBeGreaterThanOrEqual(CLICKS / 2);
  expect(under, 'dB the pick set down reads under a note').toBeGreaterThan(9.5);
  expect(Math.abs(byNotes - LATE) * 1000, 'how far out, ms').toBeLessThan(5);
  expect((LATE - byFirst) * 1000, 'ms early by the first sound in each beat').toBeGreaterThan(40);
});
