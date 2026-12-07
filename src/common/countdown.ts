/** Counting down, the same way in every tool (see Countdown.svelte). */
import type { Countdown } from './countdown.types.ts';

/**
 * A countdown of `steps` steps, each `step` seconds long (a click, or a second), at `at` seconds
 * from its end (negative before it): the steps still to come, the one under way among them, and
 * the share of its time still to go. Null until its first step and once it ends, so the number
 * shows up on the first click.
 */
export function countdownAt(at: number, step: number, steps: number): Countdown | null {
  if (at >= 0 || at < -steps * step) return null;
  return { count: Math.ceil(-at / step), left: -at / (steps * step) };
}
