import { magnitudeSpectrum } from './fft.ts';
import { analyseSpectrum, bandLevelDb } from './chroma.ts';
import { BuzzAnalyser } from './buzz.ts';
import { fitPredictor, predictionError } from './predict.ts';
import type { ToneName } from './chroma.types.ts';
import type { FilterType, ListenerCallbacks, OnsetOptions } from './listener.types.ts';

const FRAME_MS = 40;

/**
 * Spots strums. Each frame compares the spectrum of the newest ~40 ms of audio with the
 * ~40 ms before it and measures how much of the newest sound is new: the rise in each
 * frequency bin, summed, as a share of the newest slice's total (spectral flux). A strum
 * brings new notes and a pick attack, so a large share rises at once, even when it is
 * softer than the chord still ringing; a ringing chord only fades. Looking at the level
 * alone misses strums over a chord that is still loud.
 */
/**
 * Flux thresholds for a strum, by the guitar's tone. Distortion squashes the dynamics, so
 * a strum over a chord still ringing brings less that is new.
 */
export const ONSET_THRESHOLD: Record<ToneName, number> = { acoustic: 0.3, clean: 0.3, distorted: 0.2 };

export class OnsetDetector {
  sampleRate: number;
  size: number;
  lo: number;
  hi: number;
  threshold: number;
  holdOff: number;
  /** When the last strum was spotted, and the last frame's flux. */
  last = -Infinity;
  lastFlux = 0;

  constructor(sampleRate: number, { threshold = ONSET_THRESHOLD.clean, holdOff = 0.15, minHz = 70, maxHz = 5000 }: OnsetOptions = {}) {
    this.sampleRate = sampleRate;
    this.size = 2 ** Math.round(Math.log2(sampleRate * 0.04));
    const binHz = sampleRate / this.size;
    this.lo = Math.ceil(minHz / binHz);
    this.hi = Math.min(this.size / 2 - 1, Math.floor(maxHz / binHz));
    this.threshold = threshold;
    this.holdOff = holdOff;
  }

  /** How much of the newest slice is new, 0–1. */
  flux(samples: Float32Array): number {
    const { size, lo, hi } = this;
    const end = samples.length;
    const newest = magnitudeSpectrum(samples.subarray(end - size, end));
    const before = magnitudeSpectrum(samples.subarray(end - 2 * size, end - size));
    let rise = 0;
    let total = 0;
    for (let k = lo; k <= hi; k++) {
      const d = newest[k] - before[k];
      if (d > 0) rise += d;
      total += newest[k];
    }
    return total > 0 ? rise / total : 0;
  }

  /**
   * In-band level of the newest slice, in dB (as bandLevelDb). A strum out of silence
   * lifts this at once, while a long frame's level only rises once the strum fills it.
   */
  newestLevelDb(samples: Float32Array): number {
    const end = samples.length;
    return bandLevelDb(magnitudeSpectrum(samples.subarray(end - this.size, end)), this.sampleRate);
  }

  /** @param samples audio ending now; @param now seconds; @param voiced whether the frame is loud enough to judge */
  detect(samples: Float32Array, now: number, voiced: boolean): boolean {
    this.lastFlux = 0;
    if (!voiced || samples.length < 2 * this.size || now - this.last <= this.holdOff) return false;
    this.lastFlux = this.flux(samples);
    if (this.lastFlux <= this.threshold) return false;
    this.last = now;
    return true;
  }
}

/** Second-order filter (RBJ cookbook), run over `x` from rest. */
function biquad(x: Float32Array | Float64Array, sampleRate: number, type: FilterType, hz: number, q = Math.SQRT1_2): Float64Array {
  const w = (2 * Math.PI * hz) / sampleRate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const [b0, b1, b2] =
    type === 'highpass' ? [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2] : [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

/**
 * Seconds before a frame's end to place a strum that locateOnset couldn't pin down. Only
 * for clear strums (flux at least STRONG_ONSET): a weaker onset without a clear attack is
 * more likely noise.
 */
export const COARSE_ONSET = 0.03;
export const STRONG_ONSET = 0.45;

const ATTACK_BAND = [1500, 6000]; // Hz: where a pick's attack stands out from notes still ringing
const STEP_AFTER = 0.01; // seconds averaged after each candidate start…
const STEP_BEFORE = 0.02; // …against this long before it
const MIN_STEP = 0.2; // log10 energy ratio: a clear step up (about 1.6×)
const STEP_SHARE = 0.6; // the attack is within STEP_AFTER of the first step this close to the biggest one
const FLOOR = 1e-3; // 30 dB
const PICK_BEFORE = 0.015; // seconds the picker is given of what came before that stretch…
const PICK_AFTER = 0.002; // …and of what follows it
const LOOK_BACK = 0.03; // seconds before the start it placed that a string struck sooner is looked for
const FIT = 0.03; // seconds before those that the predictor is fitted to
const PREDICT_RATE = 12000; // Hz the predictor works at: a guitar's band and little else
const PREDICT_ORDER = 32; // samples each one is predicted from: 2.7 ms
const NEW_BLOCK = 0.002; // seconds of the predictor's error measured at a time
const NEW_OVER = 8; // a string struck sooner leaves this many times the error the sound before it left…
const NEW_SHARE = 0.1; // …and this share of the placed attack's: a pick touching a string leaves under a hundredth

/**
 * The AIC picker: the sample from `lo` to `hi` that best splits x[from..to) into two stretches,
 * each of one loudness: what came before, and the attack. That is where
 * k ln(mean square before) + (n - k) ln(mean square after) is least. It is how seismology and
 * ultrasonic testing time an arrival once a trigger has found it (Maeda 1985; Kurz, Grosse and
 * Reinhardt 2005: see docs/timing.md). `floor` is the energy a sample is measured from.
 */
function pickStart(x: Float64Array, from: number, to: number, lo: number, hi: number, floor: number): number {
  const n = to - from;
  const sums = new Float64Array(n + 1); // running total of energy, by sample
  for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + x[from + i] * x[from + i];
  let best = lo;
  let least = Infinity;
  for (let k = lo - from; k <= hi - from; k++) {
    const aic = k * Math.log(sums[k] / k + floor) + (n - k) * Math.log((sums[n] - sums[k]) / (n - k) + floor);
    if (aic < least) {
      least = aic;
      best = from + k;
    }
  }
  return best;
}

/**
 * A string struck up to LOOK_BACK before the start that the trigger and the picker placed. In
 * a strum over a chord still ringing, the first string can add so little energy that the
 * trigger takes the next one. But a ringing chord can be predicted (see predict.ts), and a
 * string struck can't: so a predictor is fitted to the sound before, and the first 2 ms it
 * fails on, by enough, is where that string is. The AIC picker then pins it, on the error.
 * @param placed seconds before the end of `samples` that the start was placed
 * @returns seconds before the end of `samples` that a string struck sooner began, or null if there is none
 */
function struckSooner(samples: Float32Array, sampleRate: number, placed: number): number | null {
  const by = Math.max(1, Math.round(sampleRate / PREDICT_RATE));
  const rate = sampleRate / by;
  const span = Math.min(samples.length, Math.round((placed + LOOK_BACK + FIT + 0.01) * sampleRate) + PREDICT_ORDER * by);
  const low = biquad(biquad(samples.subarray(samples.length - span), sampleRate, 'lowpass', 5000), sampleRate, 'lowpass', 5000);
  const y = new Float64Array(Math.floor(span / by)); // every `by`th sample, the last one included
  for (let i = 0; i < y.length; i++) y[i] = low[span - 1 - (y.length - 1 - i) * by];
  const start = y.length - Math.round(placed * rate);
  const fitTo = start - Math.round(LOOK_BACK * rate);
  const fitFrom = fitTo - Math.round(FIT * rate);
  if (fitFrom < PREDICT_ORDER) return null;
  const error = predictionError(y, fitPredictor(y, fitFrom, fitTo, PREDICT_ORDER), fitFrom + PREDICT_ORDER, y.length);
  const power = (from: number, to: number) => {
    let sum = 0;
    for (let n = from; n < Math.min(y.length, to); n++) sum += error[n] * error[n];
    return sum / (to - from);
  };
  const block = Math.round(NEW_BLOCK * rate);
  const attack = power(start, start + block);
  const bar = Math.max(NEW_OVER * power(fitFrom + PREDICT_ORDER, fitTo), NEW_SHARE * attack);
  // From the furthest back: a block any nearer than its own length overlaps the attack already placed.
  for (let back = Math.round(LOOK_BACK * 1000); back > NEW_BLOCK * 1000; back--) {
    const at = start - Math.round((back / 1000) * rate);
    if (power(at, at + block) < bar) continue;
    const to = Math.min(y.length, at + block + Math.round(PICK_AFTER * rate));
    const pinned = pickStart(error, at - Math.round(PICK_BEFORE * rate), to, at - Math.round(rate / 1000), Math.min(at + block, to - 1), attack * FLOOR);
    return (y.length - pinned) / rate;
  }
  return null;
}

/**
 * Pins down when a strum or a note the detector has just found began, to a millisecond or two
 * (frames come only every 40 ms). It works in two stages, a trigger and then a picker, as
 * arrival times are read in seismology, and then looks back for a string struck sooner.
 *
 * The trigger is the step up in energy in the pick-attack band: at each millisecond, the
 * energy over the next 10 ms against the 20 ms before (a short average over a long one).
 * Averaging over a stretch keeps the beating of notes still ringing from looking like a
 * step. It takes the first point with a step nearly as big as the biggest, so a louder string
 * struck later in the strum doesn't pull the time later. A step that looks 10 ms ahead is
 * already big 10 ms before the attack, so that point is not the start: it says which 10 ms
 * the start is in. The picker (pickStart) then finds the attack's first sample there.
 * The trigger can take a strum's second string for its first, over a chord still ringing:
 * struckSooner looks back for the first.
 * On synthesized strums the median error is under a millisecond (see rhythm/rhythm.test.ts).
 * @param samples audio ending now
 * @param search seconds back from the end to look in
 * @returns seconds before the end of `samples` the strum began, or null if there's no clear step
 */
export function locateOnset(samples: Float32Array, sampleRate: number, search = 0.1): number | null {
  const ms = Math.round(sampleRate / 1000);
  const settle = Math.round(sampleRate * 0.05); // let the filters settle before measuring
  const before = Math.round(STEP_BEFORE * 1000);
  const after = Math.round(STEP_AFTER * 1000);
  const length = Math.min(samples.length, settle + Math.round(sampleRate * search) + before * ms);
  const x = biquad(biquad(samples.subarray(samples.length - length), sampleRate, 'highpass', ATTACK_BAND[0]), sampleRate, 'lowpass', ATTACK_BAND[1]);
  const count = Math.floor((length - settle) / ms);
  const offset = length - count * ms;
  const sums = new Float64Array(count + 1); // running total of energy, by millisecond
  for (let b = 0; b < count; b++) {
    let e = 0;
    for (let i = offset + b * ms; i < offset + (b + 1) * ms; i++) e += x[i] * x[i];
    sums[b + 1] = sums[b] + e;
  }
  const mean = (from: number, to: number) => (sums[to] - sums[from]) / (to - from);
  // Energy is measured from a floor 30 dB under the loudest 10 ms, so a faint sound out of
  // silence (what's left of a click taken out) isn't a bigger step than the strum itself.
  let loudest = 0;
  for (let b = 0; b + after <= count; b++) loudest = Math.max(loudest, mean(b, b + after));
  const floor = loudest * FLOOR + 1e-14;
  const steps = new Float64Array(count).fill(-Infinity);
  let biggest = -Infinity;
  for (let b = before; b < count - 2; b++) {
    steps[b] = Math.log10((mean(b, Math.min(count, b + after)) + floor) / (mean(b - before, b) + floor));
    if (steps[b] > biggest) biggest = steps[b];
  }
  if (biggest < MIN_STEP) return null;
  let first = before;
  while (steps[first] < biggest * STEP_SHARE) first++;
  // The step at `first` looks `after` ms ahead, and the attack is in those.
  const sample = (b: number) => offset + Math.max(0, Math.min(count, b)) * ms; // a millisecond's first sample
  const to = sample(first + after + Math.round(PICK_AFTER * 1000));
  const start = pickStart(x, sample(first - Math.round(PICK_BEFORE * 1000)), to, sample(first), Math.min(sample(first + after), to - ms), floor / ms);
  const placed = (length - start) / sampleRate;
  return struckSooner(samples, sampleRate, placed) ?? placed;
}

const JOIN = 64; // samples two frames are matched by where they overlap
const JOIN_REACH = 1024; // samples either side of where it's expected that the overlap is looked for
const BLOCK = 128; // samples the audio, and its clock, move on by at a time
/** The share of its energy that audio read twice may differ by and still be the same audio. */
export const SAME = 0.1;

/**
 * How many samples newer `newest` is than the audio that ended with `last` (its final samples,
 * untouched): found by where the two overlap, looking outward from `expected`. Frames come
 * every 40 ms or so but the audio moves on in blocks, so only the audio itself says exactly how
 * far. Null if they overlap nowhere near: some audio was missed. In silence nothing tells
 * samples apart, and `expected` is taken.
 *
 * Some browsers hand the same audio back a little changed each time it's read (to keep a page
 * from telling one machine from another by it). So where no samples are the same, the closest
 * of the places a whole number of blocks from `expected` is taken, if it's close (see SAME).
 */
export function samplesOn(last: Float32Array, newest: Float32Array, expected: number): number | null {
  if (last.every((v) => v === last[0])) return Math.max(0, expected);
  const most = newest.length - last.length;
  let closest: number | null = null;
  let least = SAME * last.reduce((sum, v) => sum + v * v, 0);
  /** Whether the two are the same, sample for sample, `on` samples on; the closest so far is kept. */
  const joins = (on: number) => {
    if (on < 0 || on > most) return false;
    // Only a whole number of blocks on may the two differ at all, and then by less than the closest so far.
    const whole = (on - expected) % BLOCK === 0;
    const allowed = whole ? least : 0;
    const from = most - on;
    let apart = 0;
    for (let i = 0; i < last.length && apart <= allowed; i++) apart += (newest[from + i] - last[i]) ** 2;
    if (whole && apart < least) [closest, least] = [on, apart];
    return apart === 0;
  };
  for (let away = 0; away <= JOIN_REACH; away++) {
    if (joins(expected + away)) return expected + away;
    if (away && joins(expected - away)) return expected - away;
  }
  return closest;
}

/**
 * Captures the microphone and, every 40 ms, analyses the most recent ~340 ms of audio
 * for the chord, and the newest ~43 ms of it for fret buzz.
 * Each frame: { time, span, levelDb, voiced, onset, chroma, notes, partials, buzzDb, buzzTime, samples }.
 * `notes` is the peak level per semitone (see analyseSpectrum), and `partials` the spectrum they
 * came from, for checking each string (see StringEar).
 * `samples` is the analysed audio itself; it is reused, so it is only valid during the callback.
 * `buzzDb` is null when that slice is too quiet to judge.
 */
export class MicListener {
  ctx: AudioContext;
  onFrame: ListenerCallbacks['onFrame'];
  onEnded: ListenerCallbacks['onEnded'];
  onAudio: ListenerCallbacks['onAudio'];
  /** In-band level (dB) below which a frame isn't judged. */
  gateDb = -50;
  onsetThreshold = ONSET_THRESHOLD.clean;
  active = false;
  /** Seconds from the sound reaching the mic to the audio arriving, as the browser reports it. */
  inputLatency = 0.02;
  /** Seconds of audio each frame analyses. */
  frameSpan = 0.34;
  /** The device in use, once started. */
  deviceId: string | null = null;
  /** Told when it starts and stops listening, for diagnostics: null unless they're on. */
  watch: ((listening: boolean) => void) | null = null;
  stream: MediaStream | null = null;
  source: MediaStreamAudioSourceNode | null = null;
  analyser: AnalyserNode | null = null;
  sink: GainNode | null = null;
  buffer: Float32Array<ArrayBuffer> | null = null;
  buzz: BuzzAnalyser | null = null;
  onsets: OnsetDetector | null = null;
  timer: number | undefined = undefined;
  /** The samples heard so far, as the audio clock counts them, up to the end of the last frame; its final samples; and when it was read. */
  #end = 0;
  #last: Float32Array | null = null;
  #read = 0;

  constructor(ctx: AudioContext, { onFrame, onEnded, onAudio }: ListenerCallbacks = {}) {
    this.ctx = ctx;
    this.onFrame = onFrame;
    this.onEnded = onEnded;
    this.onAudio = onAudio;
  }

  async start(deviceId: string | null = null): Promise<void> {
    // Voice processing would treat a guitar as noise, so turn it all off.
    const audio: MediaTrackConstraints = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    if (deviceId) audio.deviceId = { exact: deviceId };
    const stream = await navigator.mediaDevices.getUserMedia({ audio });

    this.stop();
    const { ctx } = this;
    this.stream = stream;
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    // ~0.34 s of audio: long enough to separate neighbouring low notes (E2's 2nd harmonic vs D♯3).
    analyser.fftSize = ctx.sampleRate > 60000 ? 32768 : 16384;
    analyser.smoothingTimeConstant = 0;
    // A silent path to the output keeps every browser pulling audio through the analyser.
    const sink = ctx.createGain();
    sink.gain.value = 0;
    source.connect(analyser);
    analyser.connect(sink);
    sink.connect(ctx.destination);
    this.source = source;
    this.analyser = analyser;
    this.sink = sink;

    this.buffer = new Float32Array(analyser.fftSize);
    this.#last = null;
    this.frameSpan = analyser.fftSize / ctx.sampleRate;
    const track = stream.getAudioTracks()[0];
    const trackSettings = track?.getSettings?.() ?? {};
    this.deviceId = trackSettings.deviceId ?? null;
    const latency = trackSettings.latency;
    this.inputLatency = typeof latency === 'number' && latency > 0 && latency < 0.5 ? latency : 0.02;
    track?.addEventListener('ended', () => {
      if (this.stream === stream) this.onEnded?.();
    });

    this.buzz = new BuzzAnalyser(ctx.sampleRate);
    this.onsets = new OnsetDetector(ctx.sampleRate, { threshold: this.onsetThreshold });
    this.active = true;
    this.timer = window.setInterval(() => this.process(), FRAME_MS);
    this.watch?.(true);
  }

  stop() {
    if (this.active) this.watch?.(false);
    clearInterval(this.timer);
    this.timer = undefined;
    this.source?.disconnect();
    this.analyser?.disconnect();
    this.sink?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = this.source = this.analyser = this.sink = null;
    this.active = false;
  }

  process(): void {
    const { ctx, analyser, buffer, onsets, buzz } = this;
    if (!analyser || !buffer || !onsets || !buzz) return;
    analyser.getFloatTimeDomainData(buffer);
    const now = ctx.currentTime;
    // The audio is counted sample by sample from frame to frame, then cleaned of the app's own sounds before anything listens to it.
    const on = this.#last && samplesOn(this.#last, buffer, Math.round((now - this.#read) * ctx.sampleRate));
    const joined = on !== null;
    this.#end = joined ? this.#end + on : Math.round(now * ctx.sampleRate);
    this.#last = buffer.slice(-JOIN);
    this.#read = now;
    this.onAudio?.(buffer, this.#end, joined);
    const mag = magnitudeSpectrum(buffer);
    const levelDb = bandLevelDb(mag, ctx.sampleRate);
    const voiced = levelDb > this.gateDb;
    const onset = onsets.detect(buffer, now, voiced);

    const heard = voiced ? analyseSpectrum(mag, ctx.sampleRate) : null;
    const chroma = heard?.chroma ?? null;
    const buzzDb = buzz.measure(buffer, this.gateDb, !voiced);
    this.onFrame?.({
      time: now - this.frameSpan / 2,
      span: this.frameSpan,
      levelDb,
      voiced: chroma !== null,
      onset,
      chroma,
      notes: heard?.notes ?? null,
      partials: heard?.partials ?? null,
      buzzDb,
      buzzTime: now - buzz.span / 2,
      samples: buffer,
    });
  }
}
