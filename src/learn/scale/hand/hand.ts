/**
 * Lesson 1 of the major scale, the scale under one hand, worked out in G major: every place
 * one note is on the neck; box 1 built a note at a time, crossing to the next string
 * whenever the next note is past the pinky; and what the hand reaches anywhere on the neck.
 */
import { BOXES, degreeOf, FINGERS, G_MAJOR, midiAt, noteName, notesOf, OPEN, STRING_LABELS } from '../scale.ts';
import type { BoxNumber, Note, Place } from '../scale.types.ts';

/** The notes to see every place of, by MIDI number: the open A, D, G and B strings. */
export const TWINS = [45, 50, 55, 59];
/** The top fret the lesson's necks show. */
export const TOP = 15;

/** Things listed in a sentence: "A", "A and B", "A, B and C". */
const listed = (items: string[]) => (items.length === 1 ? items[0] : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five'];

/** Every place a note (MIDI number) is, frets 0 to TOP. */
export function placesOf(midi: number): Place[] {
  return OPEN.flatMap((open, string) => (midi - open >= 0 && midi - open <= TOP ? [{ string, fret: midi - open }] : []));
}

/**
 * Where a note is, string by string, and how far down the neck it moves on each thinner string:
 * five frets, as the strings are tuned, but four from the G string to the B.
 */
export function placesText(midi: number): string {
  const places = placesOf(midi);
  const where = places.map(({ string, fret }) =>
    fret === 0 ? `the open ${STRING_LABELS[string]} string` : `fret ${fret} on the ${STRING_LABELS[string]} string`,
  );
  const gaps = places.slice(1).map((place, i) => places[i].fret - place.fret);
  const step = gaps.includes(4)
    ? 'Each string thinner, five frets lower, except four from G to B.'
    : gaps.length === 1
      ? 'One string thinner, five frets lower.'
      : 'Each string thinner, five frets lower.';
  return `${noteName(midi, G_MAJOR)} is at ${listed(where)}. ${step}`;
}

/** Where the hand sits for box 1: the index finger on fret 2, the pinky on 5. */
export const BUILD_HAND = { lo: 2, hi: 5 };

/** Box 1 in the order it's built: up from the root, G, then the one note below it. */
export const BUILD: Note[] = (
  [
    [0, 3], [0, 5], [1, 2], [1, 3], [1, 5], [2, 2], [2, 4], [2, 5], [3, 2], [3, 4], [3, 5], [4, 3], [4, 5], [5, 2], [5, 3], [5, 5], [0, 2],
  ] as const
).map(([string, fret]) => ({ string, fret, midi: midiAt({ string, fret }) }));

const fingerAt = (fret: number) => `${FINGERS[fret - BUILD_HAND.lo]} finger`.replace('pinky finger', 'pinky');
/** The step of the build with the first sharp note, where the lesson says what a sharp is. */
const FIRST_SHARP = BUILD.findIndex((note) => noteName(note.midi, G_MAJOR).includes('♯')) + 1;

/**
 * What to say at a step of the build (1 to BUILD.length): where its note is; and when it's
 * on a new string, where it would have been on the string before, past the pinky (`ghost`),
 * and how many frets lower it is on the next. The first sharp note says what a sharp is.
 */
export function buildStep(step: number): { text: string; ghost: Place | null } {
  const note = BUILD[step - 1];
  const name = noteName(note.midi, G_MAJOR);
  const under = `under your ${fingerAt(note.fret)}`;
  const where = `${STRING_LABELS[note.string]} string, fret ${note.fret}, ${under}`;
  const sharp = step === FIRST_SHARP ? ` ${name}, said “${name[0]} sharp”, is the note one fret above ${name[0]}.` : '';
  if (step === 1) return { text: `Start on G, the root: ${where}.`, ghost: null };
  if (step === BUILD.length) {
    return {
      text: `One more: ${name} on the ${where}. It's below where you started, but it's under your hand, so it's in the box too.${sharp}`,
      ghost: null,
    };
  }
  const before = BUILD[step - 2];
  if (before.string === note.string) return { text: `${name}: ${where}.${sharp}`, ghost: null };
  const there = note.midi - OPEN[before.string];
  const lower = there - note.fret;
  const exception = lower === 4 ? ' (G to B is the exception)' : '';
  return {
    text:
      `${name} would be fret ${there} on the ${STRING_LABELS[before.string]} string: past your pinky. On the next string, the ${STRING_LABELS[note.string]}, ` +
      `it's ${WORDS[lower]} frets lower${exception}: fret ${note.fret}, ${under}.${sharp}`,
    ghost: { string: before.string, fret: there },
  };
}

/** Where each box's index finger goes, in G: box 1 on fret 2, and so on up. */
export const BOX_AT: Record<number, BoxNumber> = Object.fromEntries(BOXES.map((box) => [box.index, box.number]));

/** A note of the scale on the neck, with the hand somewhere: played under it, a stretch away, or out of reach. */
export interface HandNote extends Note {
  degree: number;
  reach: 'in' | 'stretch' | 'out';
}

/**
 * The hand with its index finger on `hand`: the scale's notes on frets 0 to TOP, and what's
 * said about them. Where a box is, its notes are played (some a fret outside the hand);
 * anywhere else, the notes under the four fingers.
 */
export function handAt(hand: number): { notes: HandNote[]; box: BoxNumber | null; text: string } {
  const number = BOX_AT[hand] ?? null;
  const box = number ? BOXES[number - 1] : null;
  const under = (fret: number) => fret >= hand && fret <= hand + 3;
  const notes: HandNote[] = OPEN.flatMap((_, string) =>
    Array.from({ length: TOP + 1 }, (_, fret) => {
      const midi = midiAt({ string, fret });
      const played = box ? box.frets[string].includes(fret) : under(fret);
      return { string, fret, midi, degree: degreeOf(midi, G_MAJOR), reach: played ? (under(fret) ? 'in' : 'stretch') : 'out' } satisfies HandNote;
    }).filter((note) => note.degree > 0),
  );
  const reached = notes.filter((note) => note.reach !== 'out').map((note) => note.midi);
  const lo = Math.min(...reached);
  const hi = Math.max(...reached);
  const name = (midi: number) => noteName(midi, G_MAJOR);
  if (box) {
    const count = notesOf(box).length;
    const all = `Box ${box.number}: ${count} notes, every note of the scale from ${name(lo)} up to ${name(hi)}`;
    const stretches = notes.filter((note) => note.reach === 'stretch');
    if (!stretches.length) return { notes, box: box.number, text: `${all}, all under your four fingers.` };
    const one = stretches.length === 1;
    // Each box stretches to one fret, below the index finger or past the pinky.
    const { fret } = stretches[0];
    const finger = fret < hand ? 'your index finger stretches back a fret' : 'your pinky stretches a fret further';
    const outside = `Fret ${fret} has ${WORDS[stretches.length]} of them, just outside your hand: ${finger} for ${one ? 'it' : 'them'}`;
    return { notes, box: box.number, text: `${all}. ${outside}.` };
  }
  const missing: string[] = [];
  for (let midi = lo; midi <= hi; midi++) if (degreeOf(midi, G_MAJOR) && !reached.includes(midi)) missing.push(name(midi));
  const one = missing.length === 1;
  return {
    notes,
    box: null,
    text:
      `${new Set(reached).size} notes under your fingers, but going up from the lowest to the highest, ${listed(missing)} ${one ? 'is' : 'are'} missing: ` +
      `you'd have to move your hand to play ${one ? 'it' : 'them'}. Not one of the five boxes.`,
  };
}
