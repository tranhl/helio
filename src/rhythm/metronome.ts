import type { Click } from './metronome.types.ts';
import type { Play } from '../common/audio/audio.types.ts';

/**
 * Rhythm mode's metronome. Its clicks are pure tones well above the notes the app listens
 * for and above the band the strum detector watches (up to 3 kHz). The strum locator
 * notches them out too (locateOnset's ignoreHz), so a click the mic picks up through the
 * speakers is never taken for a strum, or for when one began.
 */
export const CLICK = { accent: 8400, beat: 7000 }; // Hz: the bar's first beat, and the others
export const CLICK_HZ = [CLICK.beat, CLICK.accent];
export const CLICK_ATTACK = 0.005; // seconds; a gentle attack keeps the click's energy near its pitch
export const CLICK_LENGTH = 0.045;
const CLICK_GAIN = { accent: 0.6, beat: 0.38 };

const SILENT = 1e-4; // the share of its strength a click rises from and dies away to
const made = new Map<string, Float32Array>();

/** A click's samples at full volume. The same samples each time it's asked for (the echo canceller tells sounds apart by them). */
export function clickSound(accent: boolean, sampleRate: number): Float32Array {
  const key = `${accent} ${sampleRate}`;
  let sound = made.get(key);
  if (sound) return sound;
  sound = new Float32Array(Math.round(CLICK_LENGTH * sampleRate));
  for (let i = 0; i < sound.length; i++) {
    const t = i / sampleRate;
    const strength = t < CLICK_ATTACK ? SILENT ** (1 - t / CLICK_ATTACK) : SILENT ** ((t - CLICK_ATTACK) / (CLICK_LENGTH - CLICK_ATTACK));
    sound[i] = (accent ? CLICK_GAIN.accent : CLICK_GAIN.beat) * strength * Math.sin(2 * Math.PI * (accent ? CLICK.accent : CLICK.beat) * t);
  }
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

  /** Schedules every click up front. Replaces any already scheduled. */
  schedule(clicks: Click[], volume: number): void {
    this.stop();
    this.#callOff = clicks.map(({ time, accent }) => this.#play(clickSound(accent, this.#sampleRate), volume, time));
  }

  /** Silences every click still to come. */
  stop(): void {
    for (const callOff of this.#callOff) callOff();
    this.#callOff = [];
  }
}
