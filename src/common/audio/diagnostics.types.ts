import type { CueKind } from './cues.types.ts';
import type { EchoStats, Hearing } from './echo.types.ts';

/** What `helioEchoes()` returns: how the app's sounds were last heard by the microphone, and what the canceller has done so far. */
export interface EchoReport {
  hearings: Hearing[];
  stats: EchoStats;
}

/** Chrome's AudioContext.playbackStats: how the audio has reached the speakers so far. */
export interface PlaybackStats {
  /** How many times the speakers got no audio in time. */
  underrunEvents: number;
  /** Seconds of those gaps, together. */
  underrunDuration: number;
  /** Seconds of audio played. */
  totalDuration: number;
  /** Seconds from rendering to the speakers, on average. */
  averageLatency: number;
  /** The most it has been, in seconds. */
  maximumLatency: number;
}

/** The last sound cue played, and when (AudioContext time). */
export interface LastCue {
  kind: CueKind;
  at: number;
}

/** One logged underrun. */
export interface Underrun {
  /** The clock time it was seen. */
  at: string;
  /** Underruns since the last look. */
  count: number;
  /** Milliseconds of silence they left. */
  gapMs: number;
  /** What the last cue was and how long before. */
  lastCue: string;
  /** Whether the page was in the background. */
  hidden: boolean;
}
