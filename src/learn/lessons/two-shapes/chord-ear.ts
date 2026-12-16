/**
 * Hears whole chords, for the lessons that ask for one: the chord, open or barre, once the same
 * has been heard for STEADY frames in a row (≈0.12 s), once each time it settles.
 */
import { StringEar } from '../../../common/audio/string-ear.ts';
import { hearChord, shapesHeard } from './two-shapes.ts';
import type { Frame } from '../../../common/audio/listener.types.ts';
import type { Strictness } from '../../../common/audio/chroma.types.ts';
import type { ChordHeard } from './two-shapes.types.ts';

const STEADY = 3;

export class ChordEar {
  #strings = new StringEar();
  #key: string | null = null; // what the last frames heard, to see they agree
  #count = 0;

  /** A microphone frame: the chord that just settled, or null. */
  hear(frame: Frame, level: Strictness): ChordHeard | null {
    this.#strings.frame(frame);
    const heard = frame.voiced && frame.chroma ? hearChord(frame.chroma, this.#strings, level) : null;
    // The shapes it could be count too: a string that tells one from another may take longer to hear.
    const key = heard && [...heard.fits.map((f) => f.chord.id), heard.placed ? '' : '?', ...shapesHeard(heard).map((s) => s.id)].join(' ');
    if (key !== this.#key) {
      this.#key = key;
      this.#count = 0;
    }
    return heard && ++this.#count === STEADY ? heard : null;
  }

  /** Hears the chord still ringing afresh. */
  reset() {
    this.#key = null;
  }
}
