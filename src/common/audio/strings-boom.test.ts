import { expect, test } from 'vitest';
import { CHORDS } from '../chords/chords.ts';
import { describeStrings } from './chroma.ts';
import { SR, VARIANTS, acoustic, heardOf, judgeFull, templates } from './testing/strums.ts';

/**
 * Frames ending 0.6 to 0.8 s after the strum: a chord must match in three of them in a row to
 * count within 0.8 s. Each condition is heard at these frames, whatever moment it is otherwise
 * heard at.
 */
const FRAME_ENDS = [0.59, 0.63, 0.67, 0.71, 0.75, 0.79];
const FRAME = 16384 / SR;

test("a chord played right on an acoustic isn't told to mute a string for the body's boom or a string ringing in sympathy", () => {
  const told = [];
  let checks = 0;
  let alone = 0;
  for (const chord of CHORDS) {
    const voicing = templates.find((t) => t.id === chord.id)?.voicing;
    if (!voicing) throw new Error(`No voicing for ${chord.id}`);
    // Where the chord leaves only a string's own note to check, a boom on it can't be told from the string.
    const muted = voicing.muted.filter((m) => m.harmonics.length).map((m) => m.string);
    alone += voicing.muted.length - muted.length;
    if (!muted.length) continue;
    // An electric's solid body doesn't boom.
    for (const { label, opts } of VARIANTS.filter((v) => !v.opts.cabHz)) {
      for (const end of FRAME_ENDS) {
        checks++;
        const r = judgeFull(heardOf(chord.frets, { ...opts, ...acoustic(chord.frets, opts.seed ?? 1), offset: end - FRAME }), chord.id);
        const extra = r.extra.filter((s) => muted.includes(s));
        if (extra.length) told.push(`${chord.id} [${label}, ${end} s in]: mute ${describeStrings(extra)}`);
      }
    }
  }
  console.info(`${checks} frames of chords played right, the body booming and strings ringing in sympathy; ${alone} muted strings leave only their own note to check`);
  expect(told.length === 0, told.join('\n')).toBeTruthy();
});
