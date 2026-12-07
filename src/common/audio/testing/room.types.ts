/** How the app's sounds get from the speakers to the microphone in a test (see room.ts). */
export interface RoomOptions {
  sampleRate?: number;
  seed?: number;
  /** The room's reflections together, in dB against the sound straight from the speakers. */
  reflectionsDb?: number;
  /** The share of the reflections that have shifted (the player moved), and by up to how many samples. */
  movedShare?: number;
  movedBy?: number;
}

/** One sound played through the speakers in a test. */
export interface Played {
  /** Its samples, when it's played (seconds) and how loud. */
  sound: Float32Array;
  at: number;
  level: number;
}

/** How what's played reaches the microphone. */
export interface Leak {
  sampleRate?: number;
  /** Seconds from a sound being played to it reaching the microphone's audio. */
  delay: number;
  /** How far the speakers' clock runs ahead of the microphone's, in parts per million: the delay grows by it. */
  driftPpm?: number;
  /** The path it takes: from `moved` seconds on, `pathAfter` instead. */
  path: Float32Array;
  pathAfter?: Float32Array;
  moved?: number;
}
