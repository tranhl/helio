/** Setting the timing offset by playing: the types (see calibration.ts). */
import type { HeardNote } from '../../today/timing.types.ts';

/** A sound heard in a calibration: when it began, in seconds from the first click by the latency the browser reports, and how loud. */
export type Sound = Pick<HeardNote, 'at' | 'level'>;

/** The sound taken for a click's pick. */
export interface ClickPick {
  click: number;
  sound: Sound;
}
