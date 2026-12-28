/** A cached FFT plan for one size: the places to exchange, twiddles, Hann window, and scratch buffers. */
export interface FftPlan {
  n: number;
  /** Pairs of places exchanged before the stages: each place and its bit-reversal, once. */
  swaps: Uint32Array;
  /** Whether the number of stages is odd: the first is then done alone, the rest two to a pass. */
  odd: boolean;
  /** For each pass of two stages, six twiddles for each j: the first stage's, then the second's for j and for j + m. */
  stages: Float64Array;
  cos: Float64Array;
  sin: Float64Array;
  window: Float64Array;
  windowSum: number;
  re: Float64Array;
  im: Float64Array;
}
