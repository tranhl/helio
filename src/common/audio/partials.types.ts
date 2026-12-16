/** One harmonic of a note: the note (MIDI), and which harmonic (1 is the note itself). */
export interface Harmonic {
  midi: number;
  h: number;
}

/** A string, and the harmonics of its note that no other string of the voicing makes (see ownPartials). */
export interface StringPartials {
  string: number;
  partials: Harmonic[];
}
