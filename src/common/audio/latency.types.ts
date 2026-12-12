/** The timing offset Settings holds: seconds to add to the latency the browser reports (see latency.ts). */
export interface TimingOffset {
  /** The player's own, set by hand or by playing; null while they've set none. */
  set: number | null;
  /** The last one a run measured from the click as the microphone heard it; null if none has. */
  measured: number | null;
}
