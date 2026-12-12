/**
 * Linear prediction: each sample of a sound as a weighted sum of the ones just before it.
 *
 * Notes ringing on are a sum of decaying sinusoids, and that is predicted almost exactly,
 * their beating against each other included. What the predictor fails to predict is what
 * is new: a string struck since. So the error tells a quiet new string from a loud chord
 * still ringing, where their energy doesn't. Seismology times an arrival in coloured noise
 * the same way (the AR-AIC picker), and so have onset detectors for music: see docs/timing.md.
 */

const RIDGE = 1e-4; // added to the fit's diagonal, as a share of its mean: the fit doesn't chase what is 40 dB down

/**
 * The weights that best predict each of y[from + order..to) from the `order` samples before
 * it, by least squares.
 * @returns the weights, the nearest sample's first
 */
export function fitPredictor(y: Float64Array, from: number, to: number, order: number): Float64Array {
  // The normal equations, R w = r, with R's upper triangle only.
  const R = new Float64Array(order * order);
  const r = new Float64Array(order);
  for (let n = from + order; n < to; n++) {
    for (let i = 0; i < order; i++) {
      const yi = y[n - 1 - i];
      r[i] += yi * y[n];
      for (let j = i; j < order; j++) R[i * order + j] += yi * y[n - 1 - j];
    }
  }
  let trace = 0;
  for (let i = 0; i < order; i++) trace += R[i * order + i];
  const ridge = (trace / order) * RIDGE + 1e-20;
  for (let i = 0; i < order; i++) R[i * order + i] += ridge;
  // Cholesky, in place: R = U'U. Then U'v = r, and U w = v.
  for (let i = 0; i < order; i++) {
    for (let j = i; j < order; j++) {
      let v = R[i * order + j];
      for (let k = 0; k < i; k++) v -= R[k * order + i] * R[k * order + j];
      R[i * order + j] = j === i ? Math.sqrt(Math.max(v, 1e-300)) : v / R[i * order + i];
    }
  }
  const w = new Float64Array(order);
  for (let i = 0; i < order; i++) {
    let v = r[i];
    for (let k = 0; k < i; k++) v -= R[k * order + i] * w[k];
    w[i] = v / R[i * order + i];
  }
  for (let i = order - 1; i >= 0; i--) {
    let v = w[i];
    for (let k = i + 1; k < order; k++) v -= R[i * order + k] * w[k];
    w[i] = v / R[i * order + i];
  }
  return w;
}

/**
 * What the predictor leaves of y[from..to): each sample, less what its weights make of the
 * samples before it.
 * @returns an array as long as `y`, zero outside from..to
 */
export function predictionError(y: Float64Array, weights: Float64Array, from: number, to: number): Float64Array {
  const error = new Float64Array(y.length);
  for (let n = Math.max(from, weights.length); n < to; n++) {
    let v = y[n];
    for (let j = 0; j < weights.length; j++) v -= weights[j] * y[n - 1 - j];
    error[n] = v;
  }
  return error;
}
