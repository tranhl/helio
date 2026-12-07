/**
 * A countdown under way: the number showing (the seconds, or the clicks, still to come) and the
 * share of its time still to go, from 1 down to 0.
 */
export interface Countdown {
  count: number;
  left: number;
}
