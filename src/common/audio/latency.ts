/**
 * How late a run hears its player. A click is scheduled on the audio clock and leaves the
 * speakers a little later; a note played with it takes longer still to reach the app. A browser
 * reports both delays, but only roughly: Chrome on a MacBook gave 31 ms where the round trip
 * was 89, so a note played right on the click read 58 ms late.
 *
 * What a run is timed by is the browser's figure plus an offset, which Settings shows and the
 * player can set, by hand or by playing (see settings/timing). Until they do, the offset is
 * measured, the way audio latency is measured elsewhere, by a loopback test: a known sound is
 * played, and found in what is recorded on the same clock. The app's click is that sound, and
 * the echo canceller knows when each one reaches the microphone's audio (see
 * EchoCanceller.arrival). Through headphones no click comes back: the offset is then the last
 * one measured, or nothing.
 */
import type { TimingOffset } from './latency.types.ts';

/** Seconds the measured latency may move by, hearing to hearing, without the times already taken moving with it: it is drifting, not corrected. */
const JUMP = 0.002;

/** Seconds from a sound being scheduled to a note played with it reaching the analyser, as the browser reports the two halves. */
export const reportedLatency = (ctx: Pick<AudioContext, 'outputLatency' | 'baseLatency'>, inputLatency: number): number =>
  (ctx.outputLatency || ctx.baseLatency || 0) + inputLatency;

/** The offset in use: the player's, or else the last one measured, or else none. */
export const offsetInUse = ({ set, measured }: TimingOffset): number => set ?? measured ?? 0;

/** The latency one run is timed by. */
export class RunLatency {
  /** Seconds from a click being scheduled to a note played with it reaching the analyser. */
  seconds: number;
  #reported: number;
  #measure: (() => number | null) | null;
  #measured = false;

  /**
   * `reported` is the browser's figure, `offset` what Settings holds to add to it, and `measure`
   * gives the round trip as measured, or null while it can't be. An offset the player set is
   * kept to: nothing is measured.
   */
  constructor(reported: number, offset: TimingOffset, measure: () => number | null) {
    this.#reported = reported;
    this.#measure = offset.set === null ? measure : null;
    this.seconds = reported + offsetInUse(offset);
    this.read();
  }

  /**
   * Measures again. Returns how many seconds the run's clock has just been put right by: every
   * time already taken was that much late, and is to be moved earlier by it. 0 when nothing
   * was measured, and while the measure only drifts, as it does when the mic and the speakers
   * keep their own clocks: then each note is timed by the latency of its own moment.
   */
  read(): number {
    const measured = this.#measure?.() ?? null;
    if (measured === null) return 0;
    const moved = measured - this.seconds;
    this.seconds = measured;
    const corrected = !this.#measured || Math.abs(moved) > JUMP;
    this.#measured = true;
    return corrected ? moved : 0;
  }

  /** The offset this run measured, to a tenth of a millisecond, for Settings to keep; null if it measured none. */
  get found(): number | null {
    return this.#measured ? Math.round((this.seconds - this.#reported) * 1e4) / 1e4 : null;
  }
}
