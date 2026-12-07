declare global {
  interface Window {
    /** Older Safari's AudioContext. */
    webkitAudioContext?: typeof AudioContext;
  }

  interface MediaTrackSettings {
    /** Seconds from the sound to the audio arriving, where the browser reports it (Media Capture spec). */
    latency?: number;
  }
}

/**
 * Plays a sound (its samples, at the audio's sample rate) at `level`: now, or at `when` on the
 * audio clock. Returns a way to call it off.
 */
export type Play = (sound: Float32Array, level: number, when?: number) => () => void;
