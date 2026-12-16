import type { PartialLevels } from './partials.ts';

/** What the microphone heard over one frame (see MicListener). */
export interface Frame {
  /** The middle of the audio analysed (AudioContext time, seconds), and how long it is. */
  time: number;
  span: number;
  /** In-band level, dB (see bandLevelDb). */
  levelDb: number;
  /** Whether anything stood out to judge: `chroma`, `notes` and `partials` are null when not. */
  voiced: boolean;
  /** Whether a strum began in this frame. */
  onset: boolean;
  chroma: Float64Array | null;
  /** Peak level per semitone from NOTE_LOW (see analyseSpectrum), for checking each string. */
  notes: Float64Array | null;
  /** The spectrum itself, for checking each string by its own partials (see StringEar). */
  partials: PartialLevels | null;
  /** Fret buzz, dB, or null when the slice is too quiet to judge; `buzzTime` is that slice's middle. */
  buzzDb: number | null;
  buzzTime: number;
  /** The audio analysed. It is reused, so it is only valid during the callback. */
  samples: Float32Array;
}

export interface ListenerCallbacks {
  onFrame?: (frame: Frame) => void;
  /** The microphone went away (unplugged, or the permission taken back). */
  onEnded?: () => void;
  /**
   * The newest audio, before it's analysed, to be changed in place. `end` counts the samples
   * heard so far (the one after its last), on the audio clock; `joined` is false when it
   * doesn't follow on from the audio before (the first, or some was missed).
   */
  onAudio?: (samples: Float32Array, end: number, joined: boolean) => void;
}

export interface OnsetOptions {
  /** How much of the newest sound must be new (0–1). */
  threshold?: number;
  /** Seconds after a strum before another can start. */
  holdOff?: number;
  minHz?: number;
  maxHz?: number;
}

export type FilterType = 'highpass' | 'lowpass';
