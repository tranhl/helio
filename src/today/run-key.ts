/** What a timed exercise's colours say about how a note went, and what makes a run clean: RunKey and Drills' History card both explain them with these. */
import { CLEAN_SHARE } from './plan.ts';
import { NOTE_CLOSE, NOTE_TIGHT } from './timing.ts';
import type { LegendGroup } from '../common/legend.types.ts';

const ms = (seconds: number) => Math.round(seconds * 1000);

export const TIMING: LegendGroup = {
  label: 'Timing',
  items: [
    { swatch: 'tight', text: `Within ${ms(NOTE_TIGHT)} ms` },
    { swatch: 'close', text: `Within ${ms(NOTE_CLOSE)} ms` },
    { swatch: 'late', text: 'Early or late' },
    { swatch: 'wrong', text: 'Wrong note' },
    { swatch: 'missed', text: 'Not heard' },
  ],
};

export const CLEAN_RULE = `A run is clean with ${Math.round(CLEAN_SHARE * 100)}% of its notes right and within ${ms(NOTE_CLOSE)} ms.`;
