/**
 * Sines struck on the same sample, as Ringing steps them, up to six: the sample they start on,
 * the one the last of them is dropped at, how many there are, each one's sample now and the one
 * before it (`state`, a pair a sine), and the two numbers that make its next sample from those
 * (`rule`, a pair a sine).
 */
export interface Together {
  first: number;
  last: number;
  count: number;
  state: Float64Array;
  rule: Float64Array;
}
