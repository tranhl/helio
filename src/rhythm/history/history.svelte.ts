/** The player's saved Rhythm runs, kept in this browser. */
import { addRun, clearRuns, loadRuns } from './history.ts';
import type { RhythmRecord } from './history.types.ts';

class RhythmHistory {
  runs = $state.raw(loadRuns());

  /** Saves a run the stage showed the result of. */
  record(run: RhythmRecord) {
    this.runs = addRun(this.runs, run);
  }

  /** Deletes every saved Rhythm run (the Chords history, the Drills runs and the settings are kept). */
  clear() {
    clearRuns();
    this.runs = [];
  }
}

export const rhythmHistory = new RhythmHistory();
