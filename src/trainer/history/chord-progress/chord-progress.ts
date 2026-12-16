/** A chord's status (see cardStatus) in words: in its chip's title, and in the History card's legend for the chips' squares. */
import type { CardStatus } from '../spaced.types.ts';

export const STATUS_LABEL: Record<CardStatus, string> = { missed: 'Needs work', learning: 'Learning', solid: 'Solid', new: 'Not scored yet' };
