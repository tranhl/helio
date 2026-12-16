/** The player's saved runs and each chord's record, kept in this browser. */
import { addRun, clearHistory, loadCards, loadRuns, saveCards } from './history.ts';
import { review } from './cards.ts';
import type { RunRecord } from './history.types.ts';
import type { Verdict } from '../attempt.types.ts';

class History {
  runs = $state.raw(loadRuns());
  cards = $state.raw(loadCards()); // each chord's record

  /** Saves a finished run. Returns the stored record, or null if it wasn't kept. */
  record(run: RunRecord): RunRecord | null {
    const previousLast = this.runs[this.runs.length - 1];
    this.runs = addRun(this.runs, run);
    const last = this.runs[this.runs.length - 1];
    return last && last !== previousLast ? last : null;
  }

  /** Adds how a chord was just played to its record. */
  review(verdict: Verdict) {
    const card = review(this.cards[verdict.chordId], verdict.result, verdict.time);
    this.cards = { ...this.cards, [verdict.chordId]: card };
    saveCards(this.cards);
  }

  /** Deletes every saved Chords run and card (the settings, the Rhythm runs and the Drills runs are kept). */
  clear() {
    clearHistory();
    this.runs = [];
    this.cards = {};
  }
}

export const history = new History();
