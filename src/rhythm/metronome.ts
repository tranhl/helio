import { cueLevel } from '../common/audio/cues.ts';
import type { Click } from './metronome.types.ts';
import type { Play } from '../common/audio/audio.types.ts';

/**
 * The metronome's click: a short, dry tick like a studio click track's. The knock of a strike
 * and two notes that die away in a few hundredths of a second, higher on the bar's first beat.
 *
 * It sounds right where a pick's attack is listened for, so its pitch doesn't keep it out of
 * the strum and note timers' way: a click the mic picks up through the speakers is taken out
 * of the audio by the echo canceller instead (common/audio/echo.ts). Its notes are above the
 * 1.4 kHz the chord detector listens up to, as the sound cues are.
 *
 * Both clicks peak where the loudest cue does and are played at the cues' level (cueLevel), so
 * the volume slider moves the click and the cues together. A click is still the quieter: by
 * ITU-R BS.1770, which sums a sound's energy as the ear weighs it, 10 dB under the countdown's
 * tick. It rings for 6 ms where the tick is held for 30, and a sound that short is only as loud
 * as the energy in it. As loud as a cue, it would be a held tone, as a cue is.
 */
const CLICK = { accent: 2400, beat: 1600 }; // Hz: the bar's first beat, and the others
const PEAK = 0.9; // what a click peaks at, at its loudest: as the loudest cue does, just short of the most the speakers take
const CLICK_LENGTH = 0.04; // seconds
const OVERTONE = { times: 2.76, gain: 0.5, ring: 0.003 }; // a struck bar's second note: higher, quieter, sooner gone
const RING = 0.006; // seconds for the note to die away to 1/e
const KNOCK = { gain: 0.3, ring: 0.0008 }; // the strike: a burst of noise
const EDGES = [0.0005, 0.002]; // seconds it comes in over, and is faded out over at its end

const made = new Map<string, Float32Array>();

/** Noise that's the same each time it's made, from `seed`: -1 to 1. */
function noise(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 31 - 1;
  };
}

/** A click's samples at its loudest. The same samples each time it's asked for (the echo canceller tells sounds apart by them). */
export function clickSound(accent: boolean, sampleRate: number): Float32Array {
  const key = `${accent} ${sampleRate}`;
  let sound = made.get(key);
  if (sound) return sound;
  sound = new Float32Array(Math.round(CLICK_LENGTH * sampleRate));
  const hz = accent ? CLICK.accent : CLICK.beat;
  const knock = noise(accent ? 11 : 12);
  for (let i = 0; i < sound.length; i++) {
    const t = i / sampleRate;
    const edges = Math.min(1, t / EDGES[0], (sound.length - i) / (EDGES[1] * sampleRate));
    const notes = Math.exp(-t / RING) * Math.sin(2 * Math.PI * hz * t) + OVERTONE.gain * Math.exp(-t / OVERTONE.ring) * Math.sin(2 * Math.PI * OVERTONE.times * hz * t);
    sound[i] = edges * (notes + KNOCK.gain * Math.exp(-t / KNOCK.ring) * knock());
  }
  const most = sound.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  for (let i = 0; i < sound.length; i++) sound[i] *= PEAK / most;
  made.set(key, sound);
  return sound;
}

export class Metronome {
  #sampleRate: number;
  #play: Play;
  #callOff: (() => void)[] = [];

  /** `play` plays a sound on the audio clock (see play() in audio.svelte.ts). */
  constructor(sampleRate: number, play: Play) {
    this.#sampleRate = sampleRate;
    this.#play = play;
  }

  /** Schedules every click up front, at the cues' level for the player's `volume` (0–1). Replaces any already scheduled. */
  schedule(clicks: Click[], volume: number): void {
    this.stop();
    this.#callOff = clicks.map(({ time, accent }) => this.#play(clickSound(accent, this.#sampleRate), cueLevel(volume), time));
  }

  /** Silences every click still to come. */
  stop(): void {
    for (const callOff of this.#callOff) callOff();
    this.#callOff = [];
  }
}
