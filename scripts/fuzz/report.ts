/** Sums a fuzz up: how often right chords were turned down, how often mistakes got past, and which chords and strings to look at first. */
import { audible, caseOf, STRINGS } from './cases.ts';
import { calledSilent, failureOf, unrecognised } from './play.ts';
import type { Chord } from '../../src/common/chords/chords.types.ts';
import type { Case, Kind, Outcome } from './fuzz.types.ts';

interface Played {
  one: Case;
  outcome: Outcome;
}

/** A mistake that gets past this often is listed by name. */
const LEAKY = 0.3;
/** Fewer strums than this of one chord, or one mistake, say little about it. */
const ENOUGH = 5;
const MOST_LISTED = 25;

const FAMILIES = ['open', 'E shape', 'A shape', 'all'] as const;
const inFamily = ({ position }: Chord, family: (typeof FAMILIES)[number]) =>
  family === 'all' || (family === 'open' ? !position : family === `${position?.shape} shape`);

const percent = (part: number, whole: number) => (whole ? `${((100 * part) / whole).toFixed(1)}%` : '');

/** A row of the table: the share of these strums that `is` true of, for each family of chords. */
const row = (strums: Played[], is: (p: Played) => boolean) =>
  Object.fromEntries(
    FAMILIES.map((family) => {
      const some = strums.filter((p) => inFamily(p.one.chord, family));
      return [family, percent(some.filter(is).length, some.length)];
    }),
  );

const MISTAKES: Record<Exclude<Kind, 'right'>, string> = {
  silent: 'A string left out',
  deadened: 'A string deadened',
  fret: 'A finger one fret off',
  extra: 'An extra open string',
};

/** Splits items up by name. */
function grouped<T>(items: T[], nameOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(nameOf(item));
    if (group) group.push(item);
    else groups.set(nameOf(item), [item]);
  }
  return groups;
}

/** Groups strums, and lists the groups that fail the most often, worst first. */
function worst(strums: Played[], groupOf: (p: Played) => string, atLeast: number): string[] {
  return [...grouped(strums, groupOf)]
    .map(([name, group]) => {
      const failed = group.filter((p) => failureOf(p.one, p.outcome));
      return { of: group.length, share: failed.length / group.length, text: `${name}: ${failed.length} of ${group.length}`, such: failed[0]?.one.id };
    })
    .filter(({ share, of }) => of >= ENOUGH && share > 0 && share >= atLeast)
    .sort((a, b) => b.share - a.share)
    .map(({ text, such }) => `${text.padEnd(44)} such as ${such}`);
}

function list(title: string, lines: string[]) {
  if (!lines.length) return;
  console.info(`\n${title}`);
  for (const line of lines.slice(0, MOST_LISTED)) console.info(`  ${line}`);
  if (lines.length > MOST_LISTED) console.info(`  and ${lines.length - MOST_LISTED} more`);
}

export function report(outcomes: Outcome[]) {
  const strums = outcomes.map((outcome): Played => ({ one: caseOf(outcome.id), outcome }));
  const right = strums.filter((p) => p.one.kind === 'right');
  console.info(`${strums.length} strums of ${new Set(strums.map((p) => p.one.chord.id)).size} chords.`);

  if (right.length) {
    console.info('\nChords played right');
    console.table({
      'Never counted': row(right, (p) => p.outcome.accepted === null),
      'A ringing string called silent': row(right, (p) => calledSilent(p.outcome).length > 0),
      'Not recognised as the chord': row(right, (p) => unrecognised(p.outcome)),
    });
    const times = right.flatMap((p) => p.outcome.accepted ?? []).sort((a, b) => a - b);
    const at = (share: number) => times[Math.floor(share * (times.length - 1))]?.toFixed(2);
    console.info(`Counted ${at(0.5)} s after the strum (median); 95% within ${at(0.95)} s, 99% within ${at(0.99)} s.`);
    list('Turned down or told off most, by chord', worst(right, (p) => p.one.chord.id, 0.05));
    const silent = grouped(
      right.flatMap((p) => calledSilent(p.outcome).map((s) => `${p.one.chord.id} ${STRINGS[s]}`)),
      (name) => name,
    );
    list('Strings wrongly called silent most', [...silent].sort((a, b) => b[1].length - a[1].length).map(([name, all]) => `${name}: ${all.length}`));
  }

  const wrong = strums.filter((p) => p.one.kind !== 'right');
  if (!wrong.length) return;
  const heard = wrong.filter((p) => audible(p.one));
  console.info(`\nMistakes that counted as right (leaving out ${wrong.length - heard.length} strums whose mistake the sound can't give away)`);
  const kinds = (Object.keys(MISTAKES) as (keyof typeof MISTAKES)[]).filter((kind) => heard.some((p) => p.one.kind === kind));
  console.table(Object.fromEntries(kinds.map((kind) => [MISTAKES[kind], row(heard.filter((p) => p.one.kind === kind), (p) => p.outcome.accepted !== null)])));
  list('Mistakes that get past most', worst(heard, (p) => p.one.id.replace(/:\d+$/, ''), LEAKY));
}
