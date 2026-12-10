/** How an exercise is played and heard in a test (see run.ts). */
export interface Playing {
  /** Seconds either side of its time each note is picked, at most. */
  jitter?: number;
  seed?: number;
  /**
   * Seconds the last note on a string keeps ringing once the next string's first note begins:
   * 0 is the finger lifting as it's picked. The next note picked on the same string cuts it off.
   */
  ring?: number;
  /** A laptop mic's low cut, and background noise (see strum()). */
  lowCutHz?: number;
  noiseDb?: number;
  /** Seconds after its time every note is picked: a player behind the beat. */
  late?: number;
  /** How loud the click comes back through the speakers: 1 (the default) is about as loud as the pick. */
  click?: number;
  /** The click is left in the audio, not taken out of it first as the app does (see echo.ts). */
  leftIn?: boolean;
  /** Frets above the planned one that each note is played (below, under 0): the hand out of place. */
  offBy?: number[];
}
