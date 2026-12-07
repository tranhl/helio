/** Opening a block of the day's plan: the scale in Today, the rest in their own view, with TodayBanner over it. */
import { drills } from '../drills/drills.svelte.ts';
import { navigation } from '../app/navigation.svelte.ts';
import { today } from './today.svelte.ts';
import type { Block } from './today.types.ts';
import type { DrillFret } from '../drills/drills.types.ts';

export function openBlock(block: Block) {
  today.start(block.kind);
  if (block.kind === 'tune') {
    if (navigation.view !== 'tuner') navigation.toggleTuner();
  } else if (block.kind === 'chords') navigation.show('trainer');
  else if (block.kind === 'rhythm') navigation.show('rhythm');
  else if (block.kind === 'lesson') navigation.show('learn', { lesson: block.lesson });
  else if (block.kind === 'spider') {
    drills.set({ pattern: block.pattern, fret: block.fret as DrillFret, notes: block.notes });
    navigation.show('drills');
  } else if (navigation.view !== 'today') navigation.show('today');
}
