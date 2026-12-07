import { expect, test } from 'vitest';
import { CLICK, CLICK_ATTACK, CLICK_LENGTH } from '../rhythm/metronome.ts';
import { magnitudeSpectrum } from '../common/audio/fft.ts';
import { bandLevelDb } from '../common/audio/chroma.ts';
import { ONSET_THRESHOLD } from '../common/audio/listener.ts';
import { countIn, matchNotes, NoteTimer, planRun, recordRun, summarize } from './timing.ts';
import { SCALE_PATTERNS, scaleRun, spiderWalk } from './exercises.ts';
import { BOX_NUMBERS } from '../learn/scale/scale.ts';
import { mulberry32, strum } from '../common/audio/testing/synth.ts';
import type { HeardNote, TimingPlan } from './timing.types.ts';

const SR = 48000;
const SIZE = 16384; // the listener's frame: ~0.34 s of audio, every 40 ms
const HOP = 0.04;
const LEAD = 0.5; // seconds of silence before the count-in

test('a run puts its notes on the beat: eighths at 120 bpm are 0.25 s apart', () => {
  const plan = planRun(spiderWalk(1), { bpm: 120, perBeat: 2 });
  expect(plan.slot).toBe(0.25);
  expect(plan.notes[2]).toEqual({ string: 0, fret: 3, midi: 43, at: 0.5 });
  expect(plan.length).toBeCloseTo(47 * 0.25);
});

test('the count-in counts its four clicks down, 4 from the first to 1 from the last; none before them, or once the notes start', () => {
  const beat = 0.5; // 120 bpm: the clicks 2, 1.5, 1 and 0.5 s before the first beat
  expect([-2.2, -2, -1.6, -1.5, -0.6, -0.5, -0.1, 0, 0.2].map((at) => countIn(at, beat))).toEqual([null, 4, 4, 3, 2, 1, 1, null, null]);
});

test('each note heard goes to the planned note nearest it; one in the count-in, or a second for the same note, is an extra', () => {
  const plan = planRun(spiderWalk(1), { bpm: 60, perBeat: 1 }); // a note a second
  const heard: HeardNote[] = [
    { at: -0.8, midi: 41, lag: 0.08 }, // the count-in
    { at: 0.02, midi: 41, lag: 0.08 },
    { at: 0.98, midi: 42, lag: 0.08 },
    { at: 1.2, midi: 42, lag: 0.08 }, // the same note again, further off
    { at: 3.05, midi: 40, lag: 0.08 }, // the wrong pitch
  ];
  const { results, extras } = matchNotes(plan, heard);
  expect(results.slice(0, 4).map((r) => r.heard?.at ?? null)).toEqual([0.02, 0.98, null, 3.05]);
  expect(extras.map((e) => e.at)).toEqual([-0.8, 1.2]);
  expect(summarize(results, extras)).toMatchObject({ notes: 48, found: 3, right: 2, medianError: 20, meanOffset: 17, extras: 2 });
});

test('a run kept says when each extra note came: from the note nearest it, and from the click', () => {
  const plan = planRun(spiderWalk(1), { bpm: 120, perBeat: 2 }); // a click every 0.5 s, a note every 0.25 s
  const heard: HeardNote[] = [
    { at: -0.49, midi: null, lag: 0.1 }, // the speakers' click, in the count-in
    { at: 0.01, midi: 41, lag: 0.1 },
    { at: 0.18, midi: 42, lag: 0.1 }, // a finger landing on the next note before it's picked
    { at: 0.26, midi: 42, lag: 0.1 },
  ];
  const { results, extras } = matchNotes(plan, heard);
  expect(recordRun(plan, results, extras).extras).toEqual([
    { at: -490, near: null, offset: null, fromClick: 10, heard: null },
    { at: 180, near: 1, offset: -70, fromClick: 180, heard: 42 },
  ]);
});

/** How the spider walk is played and heard in a test. */
interface Playing {
  /** Seconds either side of its time each note is picked, at most. */
  jitter?: number;
  seed?: number;
  /**
   * Seconds the last note on a string keeps ringing once the next string's first note begins:
   * 0 is the finger lifting as it's picked. The next note picked on the same string cuts it off.
   */
  ring?: number;
  /** A laptop mic's low cut, and background noise (see strum()). */
  lowCutHz?: number;
  noiseDb?: number;
}

/**
 * A run played into a recording, with the count-in and the click. Returns the
 * recording, and when each note really was played.
 */
function play(plan: TimingPlan, { jitter = 0.01, seed = 1, ring = 0, lowCutHz = 0, noiseDb = -60 }: Playing): { audio: Float32Array; played: number[]; t0: number } {
  const t0 = LEAD + 4 * plan.beat;
  const audio = new Float32Array(Math.ceil((t0 + plan.length + 1) * SR));
  const rand = mulberry32(seed);
  const played = plan.notes.map((note) => note.at + (2 * rand() - 1) * jitter);
  plan.notes.forEach((note, i) => {
    const next = plan.notes[i + 1];
    // A string rings on past a crossing, but stops when it's picked again.
    const again = plan.notes.findIndex((later, j) => j > i && later.string === note.string);
    const until = Math.min(
      (played[i + 1] ?? played[i] + 0.5) - played[i] + (next && next.string !== note.string ? ring : 0),
      again < 0 ? Infinity : played[again] - played[i],
    );
    const frets = [-1, -1, -1, -1, -1, -1];
    frets[note.string] = note.fret;
    const options = { sampleRate: SR, offset: 0, length: Math.round((until + 0.1) * SR), seed: seed * 100 + i, pick: 0.4, strumMs: 0, lowCutHz, noiseDb };
    const sound = strum(frets, options);
    const from = Math.round((t0 + played[i]) * SR);
    for (let j = 0; j < sound.length && from + j < audio.length; j++) {
      const t = j / SR;
      audio[from + j] += sound[j] * (t > until ? Math.exp(-(t - until) * 60) : 1);
    }
  });
  for (let beat = -4; beat * plan.beat <= plan.length; beat++) {
    const at = t0 + beat * plan.beat;
    const accent = beat % 4 === 0;
    const from = Math.round(at * SR);
    for (let i = from; i < Math.min(audio.length, Math.round((at + CLICK_LENGTH) * SR)); i++) {
      const t = i / SR - at;
      const env = t < CLICK_ATTACK ? 1e-4 ** (1 - t / CLICK_ATTACK) : 1e-4 ** ((t - CLICK_ATTACK) / (CLICK_LENGTH - CLICK_ATTACK));
      audio[i] += 0.1 * (accent ? 1 : 0.63) * env * Math.sin(2 * Math.PI * (accent ? CLICK.accent : CLICK.beat) * t);
    }
  }
  return { audio, played, t0 };
}

/**
 * Runs the timer over a run played, a frame at a time, as the app does. Judged
 * against when each note was really played, so the timer's error isn't mixed up with the
 * player's; with the notes it missed or heard wrong.
 */
function time(plan: TimingPlan, playing: Playing = {}) {
  const { audio, played, t0 } = play(plan, playing);
  const timer = new NoteTimer(plan, SR, { threshold: ONSET_THRESHOLD.acoustic, gateDb: -50 });
  for (let now = SIZE / SR; now < audio.length / SR; now += HOP) {
    const end = Math.round(now * SR);
    const window = audio.subarray(end - SIZE, end);
    timer.hear(window, now - t0, bandLevelDb(magnitudeSpectrum(window), SR) > -50);
  }
  const asPlayed = { ...plan, notes: plan.notes.map((note, i) => ({ ...note, at: played[i] })) };
  const { results, extras } = matchNotes(asPlayed, timer.heard);
  const misses = results.flatMap(({ note, heard }, i) => (heard?.midi === note.midi ? [] : [`${i}: ${heard ? `heard ${heard.midi}` : 'missed'}`]));
  return { ...summarize(results, extras), misses };
}

const SCENARIOS: Record<string, Playing> = {
  'fingers lifting': {},
  'each string ringing on': { ring: 0.3 },
  'a laptop mic': { lowCutHz: 200, noiseDb: -45 },
};

test('single notes are timed to within 10 ms and heard right, up to sixteenths at 120 bpm', { timeout: 300_000 }, () => {
  const rows: string[] = [];
  for (const [scenario, playing] of Object.entries(SCENARIOS)) {
    for (const perBeat of [2, 4]) {
      for (const bpm of [60, 80, 100, 120]) {
        const run = `${scenario}, ${bpm} bpm ×${perBeat} (${Math.round(60_000 / bpm / perBeat)} ms apart)`;
        const s = time(planRun(spiderWalk(1), { bpm, perBeat }), playing);
        rows.push(
          `${run}: right ${s.right}/${s.notes}, found ${s.found}, error ${s.medianError} ms (mean ${s.meanOffset}, spread ${s.spread}), ` +
            `lag ${s.medianLag} ms, extras ${s.extras} ${s.misses.join('; ')}`,
        );
        expect(s.right, `${run}: notes heard right`).toBeGreaterThanOrEqual(47);
        expect(s.medianError, `${run}: median timing error, ms`).toBeLessThan(10);
        expect(s.extras, `${run}: notes heard that weren't played`).toBeLessThanOrEqual(1);
      }
    }
  }
  console.info(rows.join('\n'));
});

/**
 * Up to two notes of a run may be missed with each string ringing on: on the two lowest
 * strings, a note that starts just as one a step or less away stops ringing, or is picked
 * again while it still rings, brings too little that's new to stand out. A run with two
 * missed is still clean (see isClean).
 */
const MISSES: Record<string, number> = { 'fingers lifting': 1, 'each string ringing on': 2, 'a laptop mic': 1 };

test('a scale box in each pattern is heard right, the notes crossing strings back and forth', { timeout: 300_000 }, () => {
  const rows: string[] = [];
  for (const [scenario, playing] of Object.entries(SCENARIOS)) {
    for (const pattern of SCALE_PATTERNS) {
      for (const box of BOX_NUMBERS) {
        for (const bpm of [60, 100]) {
          const run = `${scenario}: box ${box} ${pattern} at ${bpm} bpm in eighths`;
          const s = time(planRun(scaleRun(box, pattern), { bpm, perBeat: 2 }), playing);
          rows.push(`${run}: right ${s.right}/${s.notes}, error ${s.medianError} ms, extras ${s.extras} ${s.misses.join('; ')}`);
          expect(s.notes - s.right, `${run}: notes not heard right`).toBeLessThanOrEqual(MISSES[scenario]);
          expect(s.medianError, `${run}: median timing error, ms`).toBeLessThan(10);
        }
      }
    }
  }
  console.info(rows.join('\n'));
});
