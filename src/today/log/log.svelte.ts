/**
 * The practice log (see log.ts), which every feature adds to as things are finished. It's
 * kept in every environment, so the grid has a history once Today is on. The first time it
 * loads, it's filled in from the Chords runs and lessons saved before it was kept.
 */
import { backfill, dayKey, LOG_KEY, logActivity, sanitizeLog } from './log.ts';
import { loadProgress } from '../../learn/learn.ts';
import { loadRuns } from '../../trainer/history/history.ts';
import type { Activity, PracticeLog } from './log.types.ts';

function load(): PracticeLog {
  try {
    const saved = localStorage.getItem(LOG_KEY);
    if (saved !== null) return sanitizeLog(JSON.parse(saved));
    const log = backfill(loadRuns(), Object.values(loadProgress().done));
    save(log);
    return log;
  } catch {
    return {}; // unreadable or unavailable: start afresh
  }
}

function save(log: PracticeLog) {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(log));
  } catch {
    // Storage full or unavailable: the log lasts this visit.
  }
}

class Practice {
  log = $state.raw(load());
  #listeners = new Set<(activity: Activity) => void>();

  /** Something finished, today, that took `seconds` (0 when not known). */
  record(activity: Activity, seconds = 0) {
    this.log = logActivity(this.log, dayKey(new Date()), activity, seconds);
    save(this.log);
    for (const listener of this.#listeners) listener(activity);
  }

  /** Calls `listener` with each thing finished from now on. Returns a function that stops it. */
  listen(listener: (activity: Activity) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
}

export const practice = new Practice();
