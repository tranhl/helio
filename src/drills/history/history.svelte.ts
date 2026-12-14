/** The player's saved Drills runs, kept in this browser. */
import { addRun, clearRuns, loadRuns } from './history.ts';
import type { DrillRecord } from './history.types.ts';

class DrillHistory {
  runs = $state.raw(loadRuns());

  /** Saves a spider walk or a scale played to the end. */
  record(run: DrillRecord) {
    this.runs = addRun(this.runs, run);
  }

  /** Deletes every saved Drills run (the tempo ladders, the settings, and the Chords and Rhythm history are kept). */
  clear() {
    clearRuns();
    this.runs = [];
  }
}

export const drillHistory = new DrillHistory();
