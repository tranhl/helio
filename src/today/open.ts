/** Opening a block of the day's plan: the scale in Today, the rest in their own view, with TodayBanner over it. */
import { drills } from '../drills/drills.svelte.ts';
import { navigation } from '../app/navigation.svelte.ts';
import { today } from './today.svelte.ts';
import type { Block } from './today.types.ts';

export function openBlock(block: Block) {
  today.start(block.kind);
  if (block.kind === 'tune') {
    if (navigation.view !== 'tuner') navigation.toggleTuner();
  } else if (block.kind === 'chords') navigation.show('trainer');
  else if (block.kind === 'rhythm') navigation.show('rhythm');
  else if (block.kind === 'spider') {
    // The whole pattern, whatever was played in Drills last: Today's ladder is the plain walk's. Once through, as the
    // block always was: a run picked to play several times through in Drills isn't Today's unless the player picks it again.
    drills.pickExercise(block);
    drills.setRepeats(1);
    navigation.show('drills');
  } else if (navigation.view !== 'today') navigation.show('today');
}
