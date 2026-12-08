/** What EchoCapture keeps (see capture.ts). */
import type { EchoEvent } from './echo.types.ts';

/** An EchoEvent as the log keeps it: its sound by name. */
type Named<E> = E extends { dry: Float32Array } ? Omit<E, 'dry'> & { sound: string } : E;

/** What happened to the audio, told to the capture from outside the canceller. */
export type Note =
  | { kind: 'mic'; listening: boolean; label: string | null }
  | { kind: 'context'; state: AudioContextState }
  /** The speakers got no audio in time (Chrome only): `count` times since the last look, leaving `gapMs` of silence. */
  | { kind: 'underrun'; count: number; gapMs: number }
  /** An audio device was plugged in or out. */
  | { kind: 'devices' };

/** What the capture sees in the frames themselves. */
type Seen =
  /** The delay the canceller is told to expect (seconds), each time it changes. */
  | { kind: 'latency'; seconds: number | null }
  /** Audio never given to the canceller, between two frames: `seconds` of it, filled with silence in the capture. */
  | { kind: 'gap'; seconds: number }
  /** A frame that doesn't match the audio before it where they overlap: the count of samples has slipped. Noted at the first of a run of them. */
  | { kind: 'slipped' }
  /**
   * A frame that all but matches the audio before it where they overlap: the browser changed the
   * audio a little in the reading, by `share` of its energy. Noted at the first of a run of them.
   */
  | { kind: 'changed'; share: number };

/** Something that happened, as the log keeps it… */
export type Logged = Named<EchoEvent> | Seen | Note;

/** …and when: `t`, in seconds on the audio clock. */
export type LogEntry = { t: number } & Logged;

/**
 * What the canceller was given, in order: enough to give a fresh one the same (see replay.ts).
 * `sound` is an index into CaptureLayout.sounds; times are as the canceller takes them.
 */
export type CaptureInput =
  | { kind: 'played'; sound: number; at: number; level: number }
  /** A sound called off before it ended (seconds on the audio clock). */
  | { kind: 'calledOff'; sound: number; at: number; now: number }
  | { kind: 'reset' }
  /**
   * A frame: the `length` samples that end just before sample `end` on the audio clock, and the
   * delay the canceller was told to expect then (seconds). Cut from the audio heard, or, where it
   * doesn't match the audio before it, kept whole in `samples` (as CapturedSound keeps them).
   */
  | { kind: 'frame'; end: number; length: number; latency: number | null; samples?: string };

/** A sound the app played: its name, and its samples at level 1 as 32-bit floats, little-endian, in base64. */
export interface CapturedSound {
  name: string;
  samples: string;
}

/** How the capture's WAV is laid out, and what the canceller was given over it. */
export interface CaptureLayout {
  sampleRate: number;
  /** The sample on the audio clock that the capture's first is, and how many it holds. */
  start: number;
  length: number;
  /** What each of the WAV's channels holds, in order. */
  channels: string[];
  /** Where audio never given to the canceller was filled with silence: from sample `at` on the audio clock, `samples` long. */
  gaps: { at: number; samples: number }[];
  /** Whether it holds every frame the canceller was given: a replay then starts where the canceller did. */
  complete: boolean;
  sounds: CapturedSound[];
  inputs: CaptureInput[];
}

/** How the frames came, on the audio clock, since the capture began. */
export interface Cadence {
  /** Frames cleaned. */
  frames: number;
  /** Seconds of audio from one frame's end to the next's: on average, and at most. */
  meanInterval: number;
  longestInterval: number;
  /** Seconds of audio in a frame (the newest). */
  frameLength: number;
  /** Frames that came so late that some audio was never given (an interval longer than the frame). */
  gaps: number;
  /** Frames that ended before the one before did, and frames that don't match the audio before them where they overlap: the count of samples slipped. */
  backwards: number;
  slipped: number;
  /** Frames that all but match the audio before them, changed a little in the reading; and the most any was, as a share of the audio's energy. */
  changed: number;
  changedBy: number;
}

export interface CaptureOptions {
  /** Seconds of audio kept, and entries of the log. */
  seconds?: number;
  entries?: number;
  /** A sound's name, where it's known. */
  name?: (dry: Float32Array) => string | null;
  /** The time on the audio clock (seconds), for the log. By default, the end of the newest frame. */
  clock?: () => number;
}

/** What the log says of one sound (see tally). */
export interface SoundTally {
  sound: string;
  played: number;
  /** Searches for it while it wasn't heard yet: all, found, and missed for coming too late to be searched. */
  searched: number;
  found: number;
  late: number;
  /** The best share of the audio it explained in a search that didn't find it, against the share it must. */
  bestMissed: number | null;
  needed: number | null;
  /** Hearings kept as its echo, heard whole, heard on their own, never seen whole, and times it was forgotten. */
  kept: number;
  heard: number;
  clear: number;
  unseen: number;
  forgotten: number;
  /** The share of the audio its echo explained, on average over its hearings; and its delay as last heard (seconds). */
  explained: number | null;
  delay: number | null;
}
