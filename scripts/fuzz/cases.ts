/** The strums the fuzzer plays: every chord right, then with every mistake on every string, each many times over on different guitars. */
import { CHORD_MAP } from '../../src/common/chords/chords.ts';
import { buildTemplates } from '../../src/common/audio/chroma.ts';
import { mulberry32 } from '../../src/common/audio/testing/synth.ts';
import { anyGuitar } from '../../src/common/audio/testing/any-guitar.ts';
import type { Chord } from '../../src/common/chords/chords.types.ts';
import type { Knobs } from '../../src/common/audio/testing/any-guitar.types.ts';
import type { Case, Kind, Plan } from './fuzz.types.ts';

export const KINDS: Kind[] = ['right', 'silent', 'deadened', 'fret', 'extra'];
/** How many guitars play each: a chord right, or one mistake on one string. */
const TIMES: Record<Kind, number> = { right: 60, silent: 14, deadened: 8, fret: 7, extra: 14 };
export const STRINGS = ['E', 'A', 'D', 'G', 'B', 'e'];

export const TEMPLATES = buildTemplates([...CHORD_MAP.values()]);

const chordOf = (id: string): Chord => {
  const chord = CHORD_MAP.get(id);
  if (!chord) throw new Error(`No chord is called ${id}. They are: ${[...CHORD_MAP.keys()].join(', ')}`);
  return chord;
};

/** The mistakes of a kind a chord has room for, as they're written in an id: "silent:G", "fret+1:D". */
function mistakesOf(chord: Chord, kind: Kind): string[] {
  return chord.frets.flatMap((fret, s) => {
    if (kind === 'extra') return fret < 0 ? [`extra:${STRINGS[s]}`] : [];
    if (fret < 0) return [];
    if (kind === 'fret') return fret > 0 ? [`fret-1:${STRINGS[s]}`, `fret+1:${STRINGS[s]}`] : [];
    return [`${kind}:${STRINGS[s]}`];
  });
}

/** The strum an id names. */
export function caseOf(id: string): Case {
  const [chordId, what, string] = id.split(':');
  const chord = chordOf(chordId);
  const [, name, by] = /^([a-z]+)([+-]1)?$/.exec(what) ?? [];
  const kind = KINDS.find((k) => k === name);
  if (!kind) throw new Error(`${id} isn't a strum's id: they look like Em:right:12, Em:silent:G:3 or Em:fret+1:D:5.`);
  if (kind === 'right') return { id, chord, kind, mistake: null };
  return { id, chord, kind, mistake: { kind, string: STRINGS.indexOf(string), ...(by && { by: Number(by) }) } };
}

/** Every strum in the plan, by id. */
export function idsOf({ chords, kinds, every }: Plan): string[] {
  const ids = (chords.length ? chords : [...CHORD_MAP.keys()]).flatMap((id) =>
    kinds.flatMap((kind) => {
      const what = kind === 'right' ? ['right'] : mistakesOf(chordOf(id), kind);
      return what.flatMap((w) => Array.from({ length: TIMES[kind] }, (_, i) => `${id}:${w}:${i + 1}`));
    }),
  );
  return ids.filter((_, i) => i % every === 0);
}

/** A strum's own random number: the same id always gives the same strum (FNV-1a). */
export function seedOf(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

/** The guitar that plays it. */
export const guitarOf = (id: string): Knobs => anyGuitar(mulberry32(seedOf(`${id} guitar`)));

/**
 * Whether the sound alone can give the mistake away: a string is missed only if it makes a
 * partial of its own, and one ringing that shouldn't only if it adds a note the chord hasn't.
 */
export function audible({ chord, kind, mistake }: Case): boolean {
  const voicing = TEMPLATES.find((t) => t.id === chord.id)?.voicing;
  if (kind === 'silent' || kind === 'deadened') return Boolean(voicing?.own.some((s) => s.string === mistake?.string));
  if (kind === 'extra') return Boolean(voicing?.muted.some((s) => s.string === mistake?.string));
  return true;
}
