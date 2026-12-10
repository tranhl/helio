/** The types of a verdict in words (see verdict.ts). */

/** A judged chord in words, and for one played in time, the time it took, said apart at the line's far end. */
export interface VerdictLine {
  words: string;
  time?: string;
}
