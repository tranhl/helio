/** A judged chord, in words ("G · 1.2 s", "C: low E string missing"), and the mark drawn before them. */
import { describeNotes, describeStrings } from '../../common/audio/chroma.ts';
import { chordLabel, chordOf } from '../../common/chords/chords.ts';
import { formatSeconds } from '../../common/format.ts';
import { CONFIDENT_MATCH, heardChord } from '../live.svelte.ts';
import type { IconName } from '../../common/icons.types.ts';
import type { Result, Verdict } from '../attempt.types.ts';

/** The mark before a verdict's words: a check for right, a cross for wrong, a zigzag for buzzing. */
export const VERDICT_MARK: Partial<Record<Result, IconName>> = { correct: 'check', wrong: 'cross', buzz: 'zigzag' };

export function verdictText(verdict: Verdict): string {
  const name = chordLabel(chordOf(verdict.chordId));
  if (verdict.result === 'correct') return `${name} · ${formatSeconds(verdict.time)}`;
  if (verdict.result === 'slow') return `${name}: ${formatSeconds(verdict.time)}, too slow`;
  if (verdict.result === 'silent') return `${name}: nothing heard`;
  if (verdict.result === 'skipped') return `${name}: skipped`;
  if (verdict.result === 'buzz') return `${name}: buzzing`;
  if (verdict.missing?.length) return `${name}: ${describeStrings(verdict.missing)} missing`;
  if (verdict.extra?.length) return `${name}: ${describeStrings(verdict.extra)} should be muted`;
  if (verdict.stray?.length) return `${name}: ${describeNotes(verdict.stray)}`;
  const best = heardChord(verdict.ranked);
  const heard = best && best.score >= CONFIDENT_MATCH ? chordLabel(chordOf(best.id)) : 'unclear';
  return `${name} (heard ${heard})`;
}
