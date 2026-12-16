/** Each chord's record over every attempt: how often it was right, how many times running, and how long its changes took. */
import type { Result } from '../attempt.types.ts';
import type { Card, CardStatus } from './cards.types.ts';

/** Right this many times running, a chord is solid, unless it is slow. */
const SOLID = 3;

export function newCard(): Card {
  return { reps: 0, seen: 0, correct: 0, timeSum: 0, timeCount: 0 };
}

/**
 * Returns the card after one scored attempt.
 * @param seconds how long the change took, when the chord was played (correct or slow)
 */
export function review(card: Card | undefined, result: Result, seconds: number | null = null): Card {
  const base = card ?? newCard();
  const right = result === 'correct';
  const timed = seconds !== null && Number.isFinite(seconds);
  return {
    reps: right ? base.reps + 1 : 0,
    seen: base.seen + 1,
    correct: base.correct + (right ? 1 : 0),
    timeSum: base.timeSum + (timed ? seconds : 0),
    timeCount: base.timeCount + (timed ? 1 : 0),
  };
}

/** Average change time in seconds, or null if never timed. */
export function averageTime(card: Card | undefined): number | null {
  return card && card.timeCount > 0 ? card.timeSum / card.timeCount : null;
}

/** How a chord is coming along (see CardStatus). @param slow whether it is slow for this player (see isSlow) */
export function cardStatus(card: Card | undefined, slow = false): CardStatus {
  if (!card || card.seen === 0) return 'new';
  if (card.reps === 0) return 'missed';
  return card.reps >= SOLID && !slow ? 'solid' : 'learning';
}
