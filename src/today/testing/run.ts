import { clickSound } from '../../rhythm/metronome.ts';
import { magnitudeSpectrum } from '../../common/audio/fft.ts';
import { bandLevelDb } from '../../common/audio/chroma.ts';
import { ONSET_THRESHOLD, OnsetDetector } from '../../common/audio/listener.ts';
import { matchNotes, NoteTimer, summarize } from '../timing.ts';
import { EchoCanceller } from '../../common/audio/echo.ts';
import { RunLatency } from '../../common/audio/latency.ts';
import { heardBack, roomPath } from '../../common/audio/testing/room.ts';
import { mulberry32, strum } from '../../common/audio/testing/synth.ts';
import type { TimingPlan } from '../timing.types.ts';
import type { Played } from '../../common/audio/testing/room.types.ts';
import type { Playing } from './run.types.ts';

// Shared by the note timing tests: an exercise played, synthesized, and heard by the app's timer.

/** The ways of playing the timing tests try on one string and in a scale box. */
export const SCENARIOS: Record<string, Playing> = {
  'fingers lifting': {},
  'each string ringing on': { ring: 0.3 },
  'a laptop mic': { lowCutHz: 200, noiseDb: -45 },
};

const SR = 48000;
const SIZE = 16384; // the listener's frame: ~0.34 s of audio, every 40 ms
const HOP = 0.04;
const LEAD = 0.5; // seconds of silence before the count-in

const GATE_DB = -50; // the noise gate, for the listener's frames and for the timer
const NEWEST = new OnsetDetector(SR).size; // samples in a frame's newest slice, whose level the timer goes by too
const hanns = new Map<number, { window: Float64Array; sum: number }>();

/**
 * The most a slice's level in the band can be (see bandLevelDb): its level with all of its
 * energy in the band. A spectrum holds as much energy as the windowed samples it's made of
 * (Parseval's theorem), so this needs no spectrum, and a slice whose ceiling is under the gate
 * is under the gate.
 */
function levelCeilingDb(slice: Float32Array): number {
  const n = slice.length;
  let hann = hanns.get(n);
  if (!hann) {
    const window = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    hanns.set(n, (hann = { window, sum: window.reduce((sum, w) => sum + w, 0) }));
  }
  let energy = 0;
  for (let i = 0; i < n; i++) energy += (slice[i] * hann.window[i]) ** 2;
  // Bins 1 to n/2 - 1 hold at most half of n times that; a magnitude is a bin's size times 2 over the window's sum.
  return 10 * Math.log10((2 * n * energy) / (3 * hann.sum ** 2) + 1e-12);
}

const overGate = (slice: Float32Array): boolean => bandLevelDb(magnitudeSpectrum(slice), SR) > GATE_DB;
/** The same answer, without the spectrum where the ceiling settles it (0.01 dB is kept for rounding). */
const overGateQuick = (slice: Float32Array): boolean => levelCeilingDb(slice) > GATE_DB - 0.01 && overGate(slice);

/**
 * Whether a frame is loud enough to judge, for the timer: what the listener calls `voiced`, the
 * level of the whole frame over the gate. That level is a 16384-sample spectrum, which the
 * listener takes anyway and these tests would take for nothing else: it was over half their
 * time. The timer goes by `voiced` or the newest slice's level over the gate (see
 * NoteTimer.hear), so where the newest slice is over it the answer is the same either way and
 * the frame's own level isn't worked out; nor is a spectrum taken of a slice too quiet to be
 * over the gate wherever its energy lies. A test holds this to the same notes as every frame's
 * level worked out.
 */
const loudEnough = (frame: Float32Array, everyLevel = false): boolean =>
  everyLevel ? overGate(frame) : overGateQuick(frame.subarray(frame.length - NEWEST)) || overGateQuick(frame);

const ECHO_DELAY = 0.062; // seconds from a click being played to the mic hearing it, and what the browser makes of it
const ECHO_REPORTED = 0.045;

/**
 * A run played into a recording, with the count-in and the click, heard back through the
 * speakers and a room. Returns the recording, when each note really was played, and the clicks
 * as the app played them.
 */
function play(
  plan: TimingPlan,
  { jitter = 0.01, seed = 1, ring = 0, lowCutHz = 0, noiseDb = -60, late = 0, click = 1, offBy = [] }: Playing,
): { audio: Float32Array; played: number[]; t0: number; clicks: Played[] } {
  const t0 = LEAD + 4 * plan.beat;
  const audio = new Float32Array(Math.ceil((t0 + plan.length + 1) * SR));
  const rand = mulberry32(seed);
  const played = plan.notes.map((note) => note.at + late + (2 * rand() - 1) * jitter);
  plan.notes.forEach((note, i) => {
    const next = plan.notes[i + 1];
    // A string rings on past a crossing, but stops when it's picked again.
    const again = plan.notes.findIndex((later, j) => j > i && later.string === note.string);
    const until = Math.min(
      (played[i + 1] ?? played[i] + 0.5) - played[i] + (next && next.string !== note.string ? ring : 0),
      again < 0 ? Infinity : played[again] - played[i],
    );
    const frets = [-1, -1, -1, -1, -1, -1];
    frets[note.string] = note.fret + (offBy[i] ?? 0);
    const options = { sampleRate: SR, offset: 0, length: Math.round((until + 0.1) * SR), seed: seed * 100 + i, pick: 0.4, strumMs: 0, lowCutHz, noiseDb };
    const sound = strum(frets, options);
    const from = Math.round((t0 + played[i]) * SR);
    for (let j = 0; j < sound.length && from + j < audio.length; j++) {
      const t = j / SR;
      audio[from + j] += sound[j] * (t > until ? Math.exp(-(t - until) * 60) : 1);
    }
  });
  // Each click is played early by the delay, so it reaches the mic on the beat; the accent peaks at 0.1 there.
  const clicks: Played[] = [];
  for (let beat = -4; beat * plan.beat <= plan.length; beat++) {
    clicks.push({ sound: clickSound(beat % 4 === 0, SR), at: Math.round((t0 + beat * plan.beat - ECHO_DELAY) * SR) / SR, level: (0.1 / 0.9) * click });
  }
  heardBack(clicks, audio.length, { delay: ECHO_DELAY, path: roomPath() }).forEach((v, i) => (audio[i] += v));
  return { audio, played, t0, clicks };
}

/**
 * Runs the timer over a run played, a frame at a time, as the app does: the app's own sounds
 * taken out of each frame first. Judged against when each note was really played, so the
 * timer's error isn't mixed up with the player's; with the notes it missed or heard wrong. The
 * extras are counted from the first note on (in the count-in nothing is asked for, and its first
 * clicks, not yet learned, may be heard) to half a note past the last, where the app stops
 * listening (see runner.svelte.ts). With `told`, the run's clock starts on the latency the
 * browser reports and is put right by the click as it's heard back, as the runner does it.
 */
export function time(plan: TimingPlan, playing: Playing = {}) {
  const { audio, played, t0, clicks } = play(plan, playing);
  const timer = new NoteTimer(plan, SR, { threshold: ONSET_THRESHOLD.acoustic, gateDb: GATE_DB });
  const canceller = playing.leftIn ? null : new EchoCanceller(SR);
  if (canceller) canceller.latency = ECHO_REPORTED;
  for (const click of clicks) canceller?.played(click.sound, click.at, click.level);
  const sounds = [false, true].map((accent) => clickSound(accent, SR));
  const latency = playing.told === undefined ? null : new RunLatency(playing.told, { set: null, measured: null }, () => canceller?.arrival(sounds) ?? null);
  for (let now = SIZE / SR; now < audio.length / SR; now += HOP) {
    const end = Math.round(now * SR);
    const window = audio.slice(end - SIZE, end);
    canceller?.clean(window, end);
    const moved = latency?.read() ?? 0;
    if (moved) timer.rebase(moved);
    // The first beat is played ECHO_DELAY before it reaches the mic at t0: a run told less than that hears every note late.
    timer.hear(window, now - t0 + (latency ? ECHO_DELAY - latency.seconds : 0), loudEnough(window, playing.everyLevel));
  }
  const asPlayed = { ...plan, notes: plan.notes.map((note, i) => ({ ...note, at: played[i] })) };
  const { results, extras: all } = matchNotes(asPlayed, timer.heard);
  const extras = all.filter((extra) => extra.at > -plan.slot / 2 && extra.at < plan.length + plan.slot / 2);
  const misses = results.flatMap(({ note, heard }, i) => (heard?.midi === note.midi ? [] : [`${i}: ${heard ? `heard ${heard.midi}` : 'missed'}`]));
  return { ...summarize(results, extras), misses, results };
}
