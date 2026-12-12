/** The timing tests' types (see calibration.spec.ts). */
import type { TimingPlan } from '../src/today/timing.types.ts';

declare global {
  interface Window {
    /** The picks readied, the fake microphone's id for each, one a click. */
    picks: number[];
    /** A walk readied: its plan, and the fake microphone's id for each note. */
    walk: { plan: TimingPlan; ids: number[] };
  }
}
