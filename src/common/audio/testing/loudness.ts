/**
 * How loud a short sound is, as ITU-R BS.1770 measures it (the measure behind LUFS and EBU R 128):
 * the sound is weighted as the ear weighs it (the K weighting: a shelf up above 1.5 kHz, and the
 * lows cut), and its energy is averaged over 400 ms, the standard's momentary window. A sound
 * shorter than the window is as loud as the energy in it, which is how short sounds are heard:
 * one half as long needs about 3 dB more level to sound as loud.
 */
const RATE = 48000; // Hz: the rate the standard gives its filters for
const WINDOW = 0.4; // seconds

function filtered(x: Float64Array, [b0, b1, b2, a1, a2]: number[]): Float64Array {
  const y = new Float64Array(x.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x[i], y1, v];
    y[i] = v;
  }
  return y;
}

/** The most a sound of under 400 ms reads as momentary loudness, in LUFS, played at `level`. Its samples are at 48 kHz. */
export function loudness(sound: Float32Array, level = 1): number {
  const heard = new Float64Array(Math.round(WINDOW * RATE));
  if (sound.length > heard.length) throw new Error('loudness: a sound over 400 ms needs a sliding window');
  for (let i = 0; i < sound.length; i++) heard[i] = sound[i] * level;
  const shelved = filtered(heard, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]);
  const weighted = filtered(shelved, [1, -2, 1, -1.99004745483398, 0.99007225036621]);
  return -0.691 + 10 * Math.log10(weighted.reduce((sum, v) => sum + v * v, 0) / heard.length);
}
