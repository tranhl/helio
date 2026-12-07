import { describe, expect, it } from 'vitest';
import { BUILD, buildStep, handAt, placesOf, placesText } from './hand.ts';
import { notesOf, BOXES } from '../scale.ts';

describe('lesson 1, the scale under one hand', () => {
  it('finds every place a note is', () => {
    expect(placesOf(50)).toEqual([
      { string: 0, fret: 10 },
      { string: 1, fret: 5 },
      { string: 2, fret: 0 },
    ]);
  });

  it('says where a note is, five frets lower on each thinner string, four from G to B', () => {
    expect(placesText(45)).toBe('A is at fret 5 on the low E string and the open A string. One string thinner, five frets lower.');
    expect(placesText(55)).toBe(
      'G is at fret 15 on the low E string, fret 10 on the A string, fret 5 on the D string and the open G string. Each string thinner, five frets lower.',
    );
    expect(placesText(59)).toBe(
      'B is at fret 14 on the A string, fret 9 on the D string, fret 4 on the G string and the open B string. Each string thinner, five frets lower, except four from G to B.',
    );
  });

  it('builds box 1: its notes, up from the root and then the one below', () => {
    expect(new Set(BUILD.map((n) => n.midi))).toEqual(new Set(notesOf(BOXES[0]).map((n) => n.midi)));
    expect(BUILD).toHaveLength(17);
  });

  it('says where each note is, and crosses a string, five frets lower, when the next would be past the pinky', () => {
    expect(buildStep(1).text).toBe('Start on G, the root: low E string, fret 3, under your middle finger.');
    expect(buildStep(2)).toEqual({ text: 'A: low E string, fret 5, under your pinky.', ghost: null });
    expect(buildStep(3)).toEqual({
      text: "B would be fret 7 on the low E string: past your pinky. On the next string, the A, it's five frets lower: fret 2, under your index finger.",
      ghost: { string: 0, fret: 7 },
    });
    expect(buildStep(12).text).toBe(
      "D would be fret 7 on the G string: past your pinky. On the next string, the B, it's four frets lower (G to B is the exception): fret 3, under your middle finger.",
    );
    expect(buildStep(7).text).toBe('F♯: D string, fret 4, under your ring finger. F♯, said “F sharp”, is the note one fret above F.');
    expect(buildStep(14).text).not.toContain('sharp');
    expect(buildStep(17).text).toBe(
      "One more: F♯ on the low E string, fret 2, under your index finger. It's below where you started, but it's under your hand, so it's in the box too.",
    );
    for (let step = 2; step < 17; step++) {
      const { ghost } = buildStep(step);
      if (ghost) expect(ghost.fret, `step ${step}`).toBe(7);
    }
  });

  it('finds the boxes where the hand holds the whole scale, and says what is missing elsewhere', () => {
    expect(handAt(2).text).toBe('Box 1: 17 notes, every note of the scale from F♯ up to A, all under your four fingers.');
    expect(handAt(5).text).toBe(
      'Box 2: 17 notes, every note of the scale from A up to C. Fret 4 has two of them, just outside your hand: your index finger stretches back a fret for them.',
    );
    expect(handAt(9).text).toContain('Fret 13 has one of them, just outside your hand: your pinky stretches a fret further for it.');
    expect(handAt(9).box).toBe(4);
    const four = handAt(4);
    expect(four.box).toBeNull();
    expect(four.text).toBe(
      "14 notes under your fingers, but going up from the lowest to the highest, C and G are missing: you'd have to move your hand to play them. Not one of the five boxes.",
    );
    expect(four.notes.every((n) => n.reach !== 'stretch')).toBe(true);
    expect(handAt(2).notes.filter((n) => n.reach === 'in').map((n) => n.midi)).toEqual(notesOf(BOXES[0]).map((n) => n.midi));
  });
});
