/** A timing calibration as it runs: the types (see calibrator.svelte.ts). */
import type { NoteTimer } from '../../today/timing.ts';

/** A calibration under way. */
export interface CalibratorRun {
  /** The audio-clock time of the first click. */
  t0: number;
  /** The latency the browser reports, seconds: the picks are timed by it alone. */
  reported: number;
  timer: NoteTimer;
}
