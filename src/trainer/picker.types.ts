import type { Order } from '../settings/settings.types.ts';

/** How the next chord is picked: a challenge's order, or 'focus' (the slowest chords most, in Practice). */
export type PickOrder = Order | 'focus';
