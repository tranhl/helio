/** Audio as a WAV file holds it (see wav.ts): a channel of samples each, all the same length. */
export interface Wav {
  sampleRate: number;
  channels: Float32Array[];
}
