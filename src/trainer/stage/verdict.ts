/** A judged chord, in words ("G" and its time, 1.2 s; "C: low E string missing"), and the mark drawn before them. */
import { describeNotes, describeStrings } from '../../common/audio/chroma.ts';
import { chordLabel, chordOf } from '../../common/chords/chords.ts';
import { formatSeconds } from '../../common/format.ts';
import { CONFIDENT_MATCH, heardChord } from '../live.svelte.ts';
import type { IconName } from '../../ui/icon/icons.types.ts';
import type { Result, Verdict } from '../attempt.types.ts';
import type { VerdictLine } from './verdict.types.ts';

/** The mark before a verdict's words: a check for right, a cross for wrong, a zigzag for buzzing. */
export const VERDICT_MARK: Partial<Record<Result, IconName>> = { correct: 'check', wrong: 'cross', buzz: 'zigzag' };

/** The verdict to lay out: the chord played in time with its time apart, or what went wrong. */
export function verdictLine(verdict: Verdict): VerdictLine {
  const name = chordLabel(chordOf(verdict.chordId));
  if (verdict.result === 'correct') return { words: name, time: formatSeconds(verdict.time) };
  if (verdict.result === 'slow') return { words: `${name}: ${formatSeconds(verdict.time)}, too slow` };
  if (verdict.result === 'silent') return { words: `${name}: nothing heard` };
  if (verdict.result === 'skipped') return { words: `${name}: skipped` };
  if (verdict.result === 'buzz') return { words: `${name}: buzzing` };
  if (verdict.missing?.length) return { words: `${name}: ${describeStrings(verdict.missing)} missing` };
  if (verdict.extra?.length) return { words: `${name}: ${describeStrings(verdict.extra)} should be muted` };
  if (verdict.stray?.length) return { words: `${name}: ${describeNotes(verdict.stray)}` };
  const best = heardChord(verdict.ranked);
  const heard = best && best.score >= CONFIDENT_MATCH ? chordLabel(chordOf(best.id)) : 'unclear';
  return { words: `${name} (heard ${heard})` };
}

/** The verdict as one plain string, for a tooltip: "G, 1.2 s". */
export function verdictText(verdict: Verdict): string {
  const { words, time } = verdictLine(verdict);
  return time ? `${words}, ${time}` : words;
}
