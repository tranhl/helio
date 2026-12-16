/** The listening bar's types (see LessonBar.svelte). */

/**
 * What the bar says was heard, in the parts it lays out: the chord or note (the heavy part),
 * where it was played ("E shape, fret 5", quiet beside it), and what was wrong with it ("the low E
 * string isn't ringing", in the warning colour).
 */
export interface HeardLine {
  name: string;
  where?: string;
  problem?: string;
}
