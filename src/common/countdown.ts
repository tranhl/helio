/** Counting down, the same way in every tool (see Countdown.svelte). */
import type { Countdown } from './countdown.types.ts';

/**
 * A countdown of `steps` steps, each `step` seconds long (a click, or a second), at `at` seconds
 * from its end (negative before it): the steps still to come, the one under way among them, and
 * the share of its time still to go. Before the first step it waits, full, at the first; once it
 * ends, null.
 */
export function countdownAt(at: number, step: number, steps: number): Countdown | null {
  if (at >= 0) return null;
  return { count: Math.min(steps, Math.ceil(-at / step)), left: Math.min(1, -at / (steps * step)) };
}
