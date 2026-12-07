/** What the page logs for the sync tests (see sync.spec.ts). */
export interface SyncLog {
  /** The audio context the sounds are scheduled on. */
  context: AudioContext | null;
  /** When each tone was scheduled to sound (an oscillator started), on the audio clock. */
  sounds: number[];
  /** Each number shown on a Start button, and the start of the frame it was drawn in (ms, performance.now()). */
  counts: { count: string; frame: number }[];
  /** Each note shown as due in Drills (Note 1, Note 2…), and the start of the frame it was drawn in. */
  notes: { note: number; frame: number }[];
  /** The start of every frame (ms). */
  frames: number[];
}

declare global {
  interface Window {
    syncLog: SyncLog;
  }
}
