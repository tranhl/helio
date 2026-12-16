/** Plays a strum past the app's own judges: the trainer's, which says when the chord counts, and the live readout's, frame by frame. */
import { AttemptJudge } from '../../src/trainer/attempt.ts';
import { judgeChroma, STRICTNESS } from '../../src/common/audio/chroma.ts';
import { framesOf } from '../../src/common/audio/testing/frames.ts';
import { SAMPLE_RATE, STRIKE, strumAny } from '../../src/common/audio/testing/any-guitar.ts';
import { StringEar } from '../../src/common/audio/string-ear.ts';
import { guitarOf, seedOf, TEMPLATES } from './cases.ts';
import type { Judgement, StrictnessName } from '../../src/common/audio/chroma.types.ts';
import type { Knobs } from '../../src/common/audio/testing/any-guitar.types.ts';
import type { Case, Outcome } from './fuzz.types.ts';

/** From this long after the strum (seconds), what the readout says should be right, and stay so. */
const SETTLED = 0.6;
/** A chord told off in more than this share of those frames is told off. */
const OFTEN = 0.1;

export const soundOf = ({ id, chord, mistake }: Case, knobs: Knobs) => strumAny(chord.frets, knobs, mistake, seedOf(id));

/**
 * @param watch told what the readout made of each frame, and when (seconds after the strum)
 */
export function play(one: Case, level: StrictnessName, knobs = guitarOf(one.id), watch?: (at: number, heard: Judgement, ear: StringEar) => void): Outcome {
  const { id, chord } = one;
  const strictness = STRICTNESS[level];
  const judge = new AttemptJudge({ templates: TEMPLATES, getLevel: () => strictness });
  judge.begin({ index: 0, chordId: chord.id, shownAt: -1 });
  const ear = new StringEar();
  const outcome: Outcome = { id, accepted: null, frames: 0, silent: [0, 0, 0, 0, 0, 0], extra: 0, stray: 0, unrecognised: 0 };
  for (const frame of framesOf(soundOf(one, knobs), SAMPLE_RATE)) {
    const at = frame.end - STRIKE;
    if (judge.addFrame(frame, 0)) outcome.accepted = at;
    ear.frame(frame);
    if (!frame.chroma) continue;
    const heard = judgeChroma(frame.chroma, chord.id, TEMPLATES, strictness, ear);
    watch?.(at, heard, ear);
    if (at < SETTLED) continue;
    outcome.frames++;
    for (const s of heard.missing) outcome.silent[s]++;
    if (heard.extra.length) outcome.extra++;
    if (heard.stray.length) outcome.stray++;
    if (!heard.chordOk) outcome.unrecognised++;
  }
  return outcome;
}

const often = (count: number, { frames }: Outcome) => count > OFTEN * Math.max(1, frames);
/** Strings the player was wrongly told were silent, when the chord was right. */
export const calledSilent = (o: Outcome): number[] => o.silent.flatMap((count, s) => (often(count, o) ? [s] : []));
export const unrecognised = (o: Outcome): boolean => often(o.unrecognised, o);

/** What the judge got wrong about a strum, in words, or null if nothing. */
export function failureOf({ kind }: Case, outcome: Outcome): string | null {
  if (kind !== 'right') return outcome.accepted === null ? null : 'a mistake counted as right';
  if (outcome.accepted === null) return 'the right chord never counted';
  return calledSilent(outcome).length ? 'a string that rings was called silent' : null;
}
