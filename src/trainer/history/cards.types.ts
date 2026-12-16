/** A chord's record over every attempt (see cards.ts). Times are in seconds. */
export interface Card {
  /** Right this many times running. */
  reps: number;
  seen: number;
  correct: number;
  /** The change times summed, and how many there were. */
  timeSum: number;
  timeCount: number;
}

/** Cards by chord id. */
export type Cards = Record<string, Card>;

/** 'new' (never scored), 'missed' (last attempt missed), 'learning' (right 1–2 times running, or still slow), 'solid' (3+, and not slow). */
export type CardStatus = 'new' | 'missed' | 'learning' | 'solid';
