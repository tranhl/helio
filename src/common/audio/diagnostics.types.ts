import type { CueKind } from './cues.types.ts';
import type { EchoStats, Hearing, SoundState } from './echo.types.ts';
import type { Cadence, CaptureLayout, LogEntry } from './capture.types.ts';
import type { Env } from '../env.types.ts';

/** The console helpers, on `window` in dev. */
export interface Helpers {
  helioUnderruns?: () => void;
  helioRecording?: () => void;
  helioEchoes?: () => EchoReport;
  helioDiagnose?: () => Promise<DiagnosticReport>;
}

/** What helioDiagnose() downloads as JSON, beside its capture (a WAV laid out as `capture` says). */
export interface DiagnosticReport {
  version: 1;
  where: { userAgent: string; platform: string; env: Env; time: string };
  context: ContextReport;
  microphone: MicReport;
  canceller: CancellerReport;
  log: LogEntry[];
  cadence: Cadence;
  capture: CaptureLayout;
}

/** The audio context, as the browser reports it. Times in seconds. */
export interface ContextReport {
  sampleRate: number;
  baseLatency: number;
  outputLatency: number;
  state: AudioContextState;
  currentTime: number;
  /** The output device, where the browser says (Chrome): its id, or 'none'. */
  sinkId: string | null;
  outputTimestamp: AudioTimestamp | null;
  playbackStats: PlaybackStats | null;
}

/** The AudioContext's parts that only some browsers have. */
export interface ContextExtras {
  sinkId?: string | { type: string };
  playbackStats?: PlaybackStats;
}

/** The microphone, as the browser reports it, and the devices it lists. */
export interface MicReport {
  /** Whether the microphone is on. */
  listening: boolean;
  /** The microphone as it is, or as it was when it last started or stopped; null if it never has. */
  track: TrackReport | null;
  devices: { kind: MediaDeviceKind; label: string }[];
}

export interface TrackReport {
  label: string;
  readyState: MediaStreamTrackState;
  muted: boolean;
  settings: MediaTrackSettings;
  constraints: MediaTrackConstraints;
  /** Null where the browser can't say (Firefox). */
  capabilities: MediaTrackCapabilities | null;
  /** Seconds from the sound to the audio arriving, as handed to the canceller: from the track's settings, or the default where the track reports none (or one out of range). */
  inputLatency: { seconds: number; from: 'track' | 'default'; reported: number | null };
  /** The analyser's frame: samples, and seconds. */
  frame: { samples: number; seconds: number };
}

/** The echo canceller: how it's tuned, the delay it's told to expect and where that comes from (seconds), and what it knows of each sound. */
export interface CancellerReport {
  tuning: Record<string, number | number[]>;
  latency: { told: number | null; outputLatency: number; baseLatency: number; inputLatency: number | null };
  driftPpm: number;
  stats: EchoStats;
  sounds: (Omit<SoundState, 'dry'> & { name: string; seconds: number })[];
}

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
