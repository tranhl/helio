/** What each block of the day's plan is called, what it asks for, and where it's played. */
import { SCALE_PATTERN_NAMES } from './exercises.ts';
import { LESSONS } from '../learn/lessons.ts';
import type { Block } from './today.types.ts';

export function blockTitle(block: Block): string {
  switch (block.kind) {
    case 'tune':
      return 'Tune';
    case 'spider':
      return 'Drills';
    case 'scale':
      return `Box ${block.box}, ${SCALE_PATTERN_NAMES[block.pattern]}`;
    case 'chords':
      return 'Chords';
    case 'rhythm':
      return 'Rhythm';
    case 'lesson':
      return `Lesson ${LESSONS[block.lesson].crumb}`;
  }
}

const CLIMB = 'Two clean runs in a row and the click speeds up.';

export function blockGoal(block: Block): string {
  switch (block.kind) {
    case 'tune':
      return 'Get all six strings in tune.';
    case 'spider':
      return `The spider walk, fingers ${[...block.pattern].join(' ')} from fret ${block.fret}, every note picked with the click.`;
    case 'scale':
      return `Box ${block.box} of G major ${SCALE_PATTERN_NAMES[block.pattern]}, every note picked with the click. ${CLIMB}`;
    case 'chords':
      return 'Play a run in the Chords view.';
    case 'rhythm':
      return 'Play a progression in the Rhythm view, through to the end.';
    case 'lesson':
      return `The next lesson on your path, for ${block.minutes} minutes or until it's finished.`;
  }
}

/** The button that starts a block. */
export function startLabel(block: Block): string {
  return { tune: 'Tune', spider: 'Go to Drills', scale: 'Start', chords: 'Go to Chords', rhythm: 'Go to Rhythm', lesson: 'Open the lesson' }[block.kind];
}

/** Minutes and seconds: 1:05. */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
