/** The Drills tests' types (see the drills-*.spec.ts files). */
import type { TimingPlan } from '../src/today/timing.types.ts';

declare global {
  interface Window {
    preparedWalk: { plan: TimingPlan; ids: number[] };
  }
}
