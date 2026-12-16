import type { Frame } from './listener.types.ts';

/** What the ear takes of a microphone frame. */
export type EarFrame = Pick<Frame, 'time' | 'span' | 'onset' | 'notes' | 'partials'>;
