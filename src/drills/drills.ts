/** The Drills view's picks, and reading them back. */
import { MAX_BPM, MIN_BPM, NOTE_VALUES, SPIDER_FRET, START_BPM, TODAY_NOTES } from '../today/plan.ts';
import { SPIDER_PATTERNS } from '../today/exercises.ts';
import type { DrillFret, DrillPicks } from './drills.types.ts';

export const DRILL_FRETS: DrillFret[] = [1, 3, 5, 7, 9];

export const DEFAULT_PICKS: DrillPicks = { pattern: '1234', fret: SPIDER_FRET as DrillFret, notes: TODAY_NOTES, ladder: true, bpm: START_BPM };

/** The picks as stored, read back: any that aren't one of the choices are the default. */
export function sanitizePicks(raw: unknown): DrillPicks {
  const picks = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const pattern = SPIDER_PATTERNS.find((p) => p === picks.pattern) ?? DEFAULT_PICKS.pattern;
  const fret = DRILL_FRETS.find((f) => f === picks.fret) ?? DEFAULT_PICKS.fret;
  const notes = NOTE_VALUES.find((n) => n === picks.notes) ?? DEFAULT_PICKS.notes;
  const ladder = typeof picks.ladder === 'boolean' ? picks.ladder : DEFAULT_PICKS.ladder;
  const bpm = Number.isInteger(picks.bpm) && Number(picks.bpm) >= MIN_BPM && Number(picks.bpm) <= MAX_BPM ? Number(picks.bpm) : DEFAULT_PICKS.bpm;
  return { pattern, fret, notes, ladder, bpm };
}
