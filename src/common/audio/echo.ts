/**
 * Takes the app's own sounds out of what the microphone hears, so a click or a cue coming back
 * through the speakers isn't taken for the guitar.
 *
 * The mic never hears a sound as it was played: the speakers, the room and the mic all reshape
 * it, and it arrives late by an amount the browser only roughly knows. So nothing is assumed.
 * The canceller is told of every sound the app plays (its samples, when, how loud), finds the
 * first one in the audio by the sound as played, and from then on learns what the mic hears of
 * each sound, its echo, from the mic itself. Each time the sound is played again, the echo is
 * taken out where it's expected, as it arrives; once all of it is in, it's lined up with what
 * was heard (when it arrived, to a fraction of a sample, and how loud) and taken out as heard.
 * That also follows the delay as it drifts, as it does when the mic and the speakers keep
 * their own clocks: how fast it's drifting is learned from every sound, so one played seldom
 * is still found where it has drifted to.
 *
 * An echo is only learned from a hearing it all but explains, so the guitar played over a
 * click isn't learned as part of it, and an echo that stops arriving (headphones plugged in)
 * is forgotten.
 */
import { fft } from './fft.ts';
import type { Echo, EchoState, EchoStats, EchoWatch, Fit, Sounding } from './echo.types.ts';

const LEAD = 0.005; // seconds kept before a sound arrives: where it's first found is only close
const TAIL = 0.1; // seconds of the room's answer kept after it ends
const HEAD = 0.03; // seconds of an echo's start it's lined up by: the sound straight from the speakers
const REACH = 0.001; // seconds either side of where it's expected that an echo is looked for
const NEAR = 0.01; // seconds either side of where another sound arrives that a new one is looked for
const SEARCH = [0, 0.25]; // seconds after it's played that the first sound is looked for…
const AROUND = [-0.03, 0.12]; // …or around the delay the browser reports
const FOUND = 0.35; // share of the audio where a sound is first found that the sound as played must explain
const STANDS_OUT = 4; // times the rest of the search that must stand out by
const CLEAN = 0.05; // share of a hearing its echo may leave unexplained for it to be learned from
const KEEP = 8; // hearings an echo is averaged over
const CLEAR = 0.7; // share of a hearing its echo must explain to be taken as found there
const FOLLOW = 0.5; // how far a hearing under the guitar moves the delay, at most
const QUIET = 0.05; // the guitar's share of the echo's own sound at which that's halved
const NOISE = 0.3; // how fast that share follows each hearing
const GAIN = 0.2; // how far the loudness and the drift follow each clear hearing
const DRIFT = 0.2;
const LATE = 0.1; // seconds a frame may come late and still find a sound not yet heard
const GONE = 2; // times running an echo must be missing to be forgotten
const TIE = 0.9; // share of the best match another must reach to be tried too, and how many are
const TIES = 5;
const ALIKE = 0.03; // how much less of the audio one may explain than the best does, and still be chosen for being nearer
const THERE = 0.3; // how fast an echo's being where it's expected follows each hearing, and the least of it to go on
const LOST = 0.3;
const TAPS = 8; // samples either side a shift by a fraction of a sample is worked out from
const SURE = 2; // hearings that must agree before where a sound arrives is given out: one alone may have been the guitar

/** The constants above, by name: for diagnostics. */
export const TUNING = { LEAD, TAIL, HEAD, REACH, NEAR, SEARCH, AROUND, FOUND, STANDS_OUT, CLEAN, KEEP, CLEAR, FOLLOW, QUIET, NOISE, GAIN, DRIFT, LATE, GONE, TIE, TIES, ALIKE, THERE, LOST, TAPS, SURE };

/** An echo not heard yet, or forgotten. */
const UNHEARD: Omit<Echo, 'dry'> = { shape: null, heard: 0, rival: null, delay: null, gain: 1, noise: 0, there: 1, at: 0, missing: 0 };

export class EchoCanceller {
  readonly stats: EchoStats = { learned: 0, settled: 0, missing: 0 };
  /** Told of what it's given and what it does, for diagnostics: null, and nothing is, unless they're on. */
  watch: EchoWatch | null = null;
  /** Seconds from a sound being played to it reaching the audio, as the browser reports it: where the first is looked for. */
  latency: number | null = null;
  #sampleRate: number;
  #lead: number;
  #tail: number;
  #head: number;
  #reach: number;
  #echoes = new Map<Float32Array, Echo>();
  #sounding: Sounding[] = [];
  #drift = 0; // samples a second the delay is growing by
  #drifts = 0; // hearings it rests on, as far as they count

  constructor(sampleRate: number) {
    this.#sampleRate = sampleRate;
    this.#lead = Math.round(LEAD * sampleRate);
    this.#tail = Math.round(TAIL * sampleRate);
    this.#head = Math.round(HEAD * sampleRate);
    this.#reach = Math.round(REACH * sampleRate);
  }

  /**
   * A sound the app plays: its samples at level 1 (the same array every time it's played: that's
   * how its echo is known), when it starts (seconds on the audio clock) and how loud. Returns a
   * way to say it was called off, given the time on the audio clock: if it hadn't started, it
   * isn't expected.
   */
  played(dry: Float32Array, at: number, level: number): (now: number) => void {
    if (level <= 0 || dry.length === 0) return () => {};
    let echo = this.#echoes.get(dry);
    if (!echo) this.#echoes.set(dry, (echo = { dry, ...UNHEARD }));
    const sounding: Sounding = { echo, at: at * this.#sampleRate, level, found: false, out: null, from: 0, settled: false };
    this.#sounding.push(sounding);
    this.watch?.event({ kind: 'played', dry, at, level });
    return (now) => {
      this.watch?.event({ kind: 'calledOff', dry, at, now });
      if (now * this.#sampleRate < sounding.at) this.#sounding = this.#sounding.filter((s) => s !== sounding);
    };
  }

  /**
   * Forgets every echo: the mic or the speakers have changed, or some audio was missed and the
   * count of it has slipped. The sounds still to come are expected all the same, and learned afresh.
   */
  reset(): void {
    for (const echo of this.#echoes.values()) Object.assign(echo, UNHEARD);
    for (const sounding of this.#sounding) Object.assign(sounding, { found: false, out: null, settled: false });
    this.#drift = 0;
    this.#drifts = 0;
    this.watch?.event({ kind: 'reset' });
  }

  /** What it knows now: for diagnostics. */
  state(): EchoState {
    const sr = this.#sampleRate;
    return {
      latency: this.latency,
      driftPpm: (this.#drift / sr) * 1e6,
      stats: { ...this.stats },
      sounds: [...this.#echoes.values()].map((e) => ({
        dry: e.dry,
        learned: e.shape !== null,
        heard: e.heard,
        delay: e.delay === null ? null : (e.delay + this.#lead) / sr,
        gain: e.gain,
        noise: e.noise,
        there: e.there,
        missing: e.missing,
        lastHeard: e.at / sr,
      })),
    };
  }

  /**
   * Seconds from one of these sounds being played to it reaching the microphone's audio, as the
   * mic has heard it: the whole round trip, through the speakers, the air and the mic, which a
   * browser reports only roughly (see latency.ts). The one heard most often is asked. Null until
   * one has been heard twice where it was expected, and while it's lost.
   */
  arrival(sounds: Float32Array[]): number | null {
    let best: Echo | null = null;
    for (const dry of sounds) {
      const e = this.#echoes.get(dry);
      if (e && e.delay !== null && e.heard >= SURE && e.there >= LOST && (!best || e.heard > best.heard)) best = e;
    }
    return best ? (best.delay! + this.#lead) / this.#sampleRate : null;
  }

  /**
   * Takes the app's sounds out of the newest audio, in place. `end` is the sample on the audio
   * clock just after its last: the same audio must come with the same count each time, so a
   * frame that overlaps the last one ends exactly as many samples later as it has new ones.
   */
  clean(samples: Float32Array, end: number): void {
    const start = end - samples.length;
    this.watch?.given(samples, end, this.latency);
    this.#sounding = this.#sounding.filter((s) => this.#hear(samples, start, s));
    this.watch?.cleaned(samples, end);
  }

  /** One sound in the newest audio; false once it's behind it. */
  #hear(samples: Float32Array, start: number, s: Sounding): boolean {
    const end = start + samples.length;
    const e = s.echo;
    const span = this.#lead + e.dry.length + this.#tail;
    if (!e.shape && !s.found) {
      // Not heard yet. Once all of where it may start is in, it's found by the sound as played.
      const [lo, hi] = this.#search(e, s, samples.length);
      if (s.at + hi + e.dry.length > end) return true;
      if (s.at + lo < start) {
        this.watch?.event({ kind: 'late', dry: e.dry, at: s.at / this.#sampleRate, window: [lo / this.#sampleRate, hi / this.#sampleRate] });
        return false;
      }
      if (!this.#find(samples, start, s, lo, hi)) return false;
    }
    if (e.delay === null) return false;
    const from = s.at + e.delay + (this.#drift * (s.at - e.at)) / this.#sampleRate;
    const margin = this.#reach + TAPS + 2;
    if (from - margin >= end) return true; // still to come
    if (!s.settled && from + span + margin <= end) {
      if (from - margin < start) {
        // Never seen whole.
        this.watch?.event({ kind: 'unseen', dry: e.dry, at: s.at / this.#sampleRate });
        return false;
      }
      if (e.shape) this.#settle(samples, start, s, from);
      else this.#keep(samples, start, s, from);
    } else if (e.shape && e.there >= LOST && !s.out && !s.settled) {
      // Arriving: taken out as expected, from where the last one was heard.
      s.from = Math.floor(from);
      s.out = scaled(delayed(e.shape, from - s.from), s.level * e.gain);
    }
    if (s.out) {
      const a = Math.max(s.from, start);
      const b = Math.min(s.from + s.out.length, end);
      for (let i = a; i < b; i++) samples[i - start] -= s.out[i - s.from];
    }
    return from + span + margin > start;
  }

  /** Where a sound not yet heard may arrive, in samples after it's played. */
  #search(e: Echo, s: Sounding, length: number): [number, number] {
    const sr = this.#sampleRate;
    let lo = SEARCH[0] * sr;
    let hi = SEARCH[1] * sr;
    const known = e.delay !== null ? e : [...this.#echoes.values()].find((o) => o.delay !== null);
    if (known) {
      const arrives = known.delay! + this.#lead + (this.#drift * (s.at - known.at)) / sr;
      [lo, hi] = [arrives - NEAR * sr, arrives + NEAR * sr];
    } else if (this.latency !== null) {
      [lo, hi] = [Math.max(0, (this.latency + AROUND[0]) * sr), (this.latency + AROUND[1]) * sr];
    }
    // All of it must be in the audio at once, with room for a frame to come late.
    return [lo, Math.min(hi, lo + length - e.dry.length - LATE * sr)];
  }

  /**
   * Finds a sound not yet heard by the sound as played (whatever phase it arrives in): where
   * that explains enough of the audio and stands out from the rest. False if it isn't there.
   */
  #find(samples: Float32Array, start: number, s: Sounding, lo: number, hi: number): boolean {
    const e = s.echo;
    const first = Math.floor(s.at + lo) - start;
    const lags = Math.ceil(hi - lo) + 1;
    const length = e.dry.length;
    const size = 2 ** Math.ceil(Math.log2(lags + 2 * length));
    const xr = new Float64Array(size);
    const xi = new Float64Array(size);
    const dr = new Float64Array(size);
    const di = new Float64Array(size);
    for (let i = 0; i < lags + length && first + i < samples.length; i++) xr[i] = samples[first + i];
    let dryEnergy = 0;
    for (let i = 0; i < length; i++) {
      dr[i] = e.dry[i];
      dryEnergy += e.dry[i] ** 2;
    }
    fft(xr, xi);
    fft(dr, di);
    // The audio against the sound as played, at every lag, as a turning arrow: its length is how well they match in any phase.
    for (let k = 0; k < size; k++) {
      const keep = k === 0 || k === size / 2 ? 1 : k < size / 2 ? 2 : 0;
      const re = (xr[k] * dr[k] + xi[k] * di[k]) * keep;
      const im = (xi[k] * dr[k] - xr[k] * di[k]) * keep;
      xr[k] = re;
      xi[k] = im;
    }
    fft(xi, xr); // the inverse, by swapping the parts
    const match = new Float64Array(lags);
    let best = 0;
    for (let l = 0; l < lags; l++) {
      match[l] = Math.hypot(xr[l], xi[l]) / size;
      if (match[l] > match[best]) best = l;
    }
    let energy = 0;
    for (let i = 0; i < length; i++) energy += samples[first + best + i] ** 2;
    const explained = energy > 0 ? match[best] ** 2 / (dryEnergy * energy) : 0;
    const rest = Float64Array.from(match).sort()[lags >> 1];
    const wide = hi - lo > 4 * NEAR * this.#sampleRate;
    const missed = explained < FOUND || (wide && match[best] < STANDS_OUT * rest);
    const sr = this.#sampleRate;
    this.watch?.event({
      kind: 'searched',
      dry: e.dry,
      at: s.at / sr,
      search: {
        window: [lo / sr, hi / sr],
        delay: (start + first + best - s.at) / sr,
        explained,
        needed: FOUND,
        standsOut: rest > 0 ? match[best] / rest : null,
        mustStandOut: wide ? STANDS_OUT : null,
        found: !missed,
      },
    });
    if (missed) return false;
    e.delay = start + first + best - this.#lead - s.at;
    e.at = s.at;
    s.found = true;
    return true;
  }

  /** A sound's first hearing, all in: kept as its echo. It isn't taken out itself. */
  #keep(samples: Float32Array, start: number, s: Sounding, from: number): void {
    const e = s.echo;
    const whole = Math.round(from);
    e.shape = scaled(samples.slice(whole - start, whole - start + this.#lead + e.dry.length + this.#tail), 1 / s.level);
    e.heard = 1;
    e.rival = null;
    e.delay = whole - s.at;
    e.gain = 1;
    e.noise = 0;
    e.there = 1;
    e.at = s.at;
    e.missing = 0;
    s.settled = true;
    this.stats.learned++;
    this.watch?.event({ kind: 'kept', dry: e.dry, at: s.at / this.#sampleRate, delay: (whole - s.at + this.#lead) / this.#sampleRate });
  }

  /** A sound heard whole: lined up with its echo, taken out as heard, and learned from if the echo all but explains it. */
  #settle(samples: Float32Array, start: number, s: Sounding, from: number): void {
    const e = s.echo;
    const shape = e.shape!;
    const fit = this.#fit(samples, start, shape, from);
    const expected = s.level * e.gain;
    // Expected, loud enough to stand out there, and not half of it there: it's missing.
    const missing = expected ** 2 * fit.shapeEnergy > 0.25 * fit.energy && fit.gain < 0.5 * expected;
    e.missing = missing ? e.missing + 1 : fit.gain >= 0.5 * expected ? 0 : e.missing;
    if (e.missing >= GONE) {
      this.stats.missing++;
      Object.assign(e, UNHEARD);
      s.out = null;
      s.settled = true;
      this.watch?.event({ kind: 'forgotten', dry: e.dry, at: s.at / this.#sampleRate });
      return;
    }
    const seconds = (s.at - e.at) / this.#sampleRate;
    let off: number;
    if (fit.gain > 0 && fit.explained >= CLEAR) {
      // It stands clear of everything else there: it is where it's found, as loud as it's found.
      off = fit.start - from;
      e.there = 1;
      e.noise += NOISE * ((fit.gain / expected - 1) ** 2 - e.noise);
      e.gain += GAIN * (fit.gain / s.level - e.gain);
      if (seconds > 0.05) {
        // The first few clear hearings set the drift between them; after that it follows slowly.
        this.#drifts = Math.min(this.#drifts + 1, 1 / DRIFT);
        this.#drift += off / seconds / this.#drifts;
      }
    } else {
      // Under the guitar the best match may be the guitar. So it isn't looked for: where it's
      // expected, the echo's own slope says which way it's off, and it's nudged that way, the
      // less the more the guitar has been in its way.
      const near = this.#near(samples, start, shape, from, expected);
      const over = near.gain - 1;
      e.noise += NOISE * (over ** 2 - e.noise);
      // Hearing after hearing it should be there, as loud as expected. Once it mostly isn't,
      // it has moved or gone: it's left alone until it's next heard clearly.
      e.there += (THERE / (1 + e.noise)) * (Math.max(-1, Math.min(2, near.gain)) - e.there);
      const follow = e.there < LOST ? 0 : FOLLOW / (1 + e.noise / QUIET);
      off = follow * Math.max(-1, Math.min(1, near.off));
      e.gain *= 1 + 0.5 * follow * Math.max(-0.5, Math.min(0.5, over));
      if (seconds > 0.05) this.#drift += (DRIFT * off) / seconds;
    }
    e.delay = from + off - s.at;
    e.at = s.at;
    s.from = Math.floor(from + off);
    s.out = e.there < LOST ? null : scaled(delayed(shape, from + off - s.from), s.level * e.gain);
    s.settled = true;
    this.stats.settled++;
    this.watch?.event({
      kind: 'heard',
      dry: e.dry,
      hearing: {
        at: s.at / this.#sampleRate,
        length: e.dry.length / this.#sampleRate,
        explained: fit.explained,
        clear: fit.gain > 0 && fit.explained >= CLEAR,
        off,
        loud: fit.gain / expected,
        delay: (from + off - s.at + this.#lead) / this.#sampleRate,
        driftPpm: (this.#drift / this.#sampleRate) * 1e6,
        noise: e.noise,
        there: e.there,
      },
    });

    if (fit.gain > 0 && 1 - fit.explained < CLEAN) {
      const heard = scaled(this.#taken(samples, start, fit.start, shape.length), 1 / fit.gain);
      e.heard = Math.min(e.heard + 1, KEEP);
      e.shape = shape.map((v, i) => v + (heard[i] - v) / e.heard);
      e.rival = null;
      this.stats.learned++;
    } else if (e.heard < 2) {
      // An echo heard once may have had the guitar in it. Two hearings that agree with each other and not with it replace it.
      const rival = e.rival && this.#fit(samples, start, e.rival, from);
      if (e.rival && rival && rival.gain > 0 && 1 - rival.explained < CLEAN) {
        const heard = scaled(this.#taken(samples, start, rival.start, shape.length), 1 / rival.gain);
        e.shape = e.rival.map((v, i) => (v + heard[i]) / 2);
        e.heard = 2;
        e.rival = null;
        e.delay = rival.start - s.at;
        e.gain = rival.gain / s.level;
        e.there = 1;
        s.out = null;
        this.stats.learned++;
      } else {
        e.rival = scaled(this.#taken(samples, start, from, shape.length), 1 / s.level);
      }
    }
  }

  /**
   * A shape where it's expected, without looking either side: how loud it is there against
   * `expected`, and how far off it seems (samples), from how its match leans a sample early
   * against a sample late.
   */
  #near(samples: Float32Array, start: number, shape: Float32Array, from: number, expected: number): { gain: number; off: number } {
    const head = Math.min(shape.length, this.#head);
    const whole = Math.floor(from);
    const lined = delayed(shape.subarray(0, head + TAPS), from - whole).subarray(0, head);
    const base = whole - start;
    let [on, early, late, own, next] = [0, 0, 0, 0, 0];
    for (let m = 0; m < head; m++) {
      on += lined[m] * samples[base + m];
      early += lined[m] * samples[base + m - 1];
      late += lined[m] * samples[base + m + 1];
      own += lined[m] * lined[m];
      if (m + 1 < head) next += lined[m] * lined[m + 1];
    }
    if (own <= 0 || own === next) return { gain: 0, off: 0 };
    return { gain: on / own / expected, off: (late - early) / (4 * expected * (own - next)) };
  }

  /** `length` samples of the audio from `from`, which needn't be a whole sample. */
  #taken(samples: Float32Array, start: number, from: number, length: number): Float32Array {
    const whole = Math.floor(from);
    const around = samples.subarray(whole - start - TAPS, whole - start + length + TAPS);
    return delayed(around, whole - from).subarray(TAPS, TAPS + length);
  }

  /**
   * Lines a shape up with the audio near `from`: where it matches best, to a fraction of a
   * sample, by its head; then how loud it is there and how much of the audio it explains, over
   * all of it. A sound that's nearly a pure tone matches almost as well a wave early or late, so
   * each near-tie is tried, and the one that explains most of the audio is kept.
   */
  #fit(samples: Float32Array, start: number, shape: Float32Array, from: number): Fit {
    const head = Math.min(shape.length, this.#head);
    const reach = this.#reach;
    /** The shape's head against the audio, `shift` samples from `at`. */
    const matches = (at: number, shifts: number[]): number[] => {
      const whole = Math.floor(at);
      const lined = delayed(shape.subarray(0, head + TAPS), at - whole).subarray(0, head);
      return shifts.map((shift) => {
        let sum = 0;
        for (let m = 0, base = whole + shift - start; m < head; m++) sum += lined[m] * samples[base + m];
        return sum;
      });
    };
    /** The top of the curve through a match and the two beside it, in samples from the middle one. */
    const top = (a: number, b: number, c: number) => (a - 2 * b + c < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / (a - 2 * b + c))) : 0);
    const sums = matches(from, Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach));
    const most = Math.max(...sums);
    // The best match, and the near-ties nearest where it's expected.
    const ties = sums
      .map((sum, i) => ({ sum, i }))
      .filter(({ sum, i }) => sum >= TIE * most && sum >= (sums[i - 1] ?? -Infinity) && sum > (sums[i + 1] ?? -Infinity))
      .sort((a, b) => (b.sum === most ? 1 : 0) - (a.sum === most ? 1 : 0) || Math.abs(a.i - reach) - Math.abs(b.i - reach))
      .slice(0, TIES);
    const fits = ties.map(({ i }) => {
      let at = from + i - reach + (i > 0 && i < sums.length - 1 ? top(sums[i - 1], sums[i], sums[i + 1]) : 0);
      at += top(...(matches(at, [-1, 0, 1]) as [number, number, number])); // once more, from between the samples
      return this.#measure(samples, start, shape, at);
    });
    // Of those that explain about as much as any, the one nearest where it's expected: a
    // wave's difference in how much is explained is less than the room's noise makes.
    const explained = Math.max(...fits.map((fit) => fit.explained));
    const best = fits.filter((fit) => fit.explained >= explained - ALIKE).sort((a, b) => Math.abs(a.start - from) - Math.abs(b.start - from))[0];
    return best ?? this.#measure(samples, start, shape, from);
  }

  /** How loud a shape is in the audio at `at`, and how much of the audio there it explains. */
  #measure(samples: Float32Array, start: number, shape: Float32Array, at: number): Fit {
    const whole = Math.floor(at);
    const lined = delayed(shape, at - whole);
    let cross = 0;
    let energy = 0;
    let shapeEnergy = 0;
    for (let m = 0; m < lined.length; m++) {
      const x = samples[whole - start + m];
      cross += lined[m] * x;
      energy += x * x;
      shapeEnergy += lined[m] * lined[m];
    }
    const gain = shapeEnergy > 0 ? cross / shapeEnergy : 0;
    return { start: at, gain, explained: gain > 0 && energy > 0 ? cross ** 2 / (energy * shapeEnergy) : 0, energy, shapeEnergy };
  }
}

const scaled = (samples: Float32Array, by: number) => samples.map((v) => v * by);

/** `samples` shifted later by `by` samples (−1 to 1), by a windowed sinc: what was between the samples, read off. */
export function delayed(samples: Float32Array, by: number): Float32Array {
  if (by === 0) return samples.slice();
  const kernel = new Float64Array(2 * TAPS + 1);
  let total = 0;
  for (let k = -TAPS; k <= TAPS; k++) {
    const t = k - by;
    if (Math.abs(t) >= TAPS) continue;
    const sinc = t === 0 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t);
    kernel[k + TAPS] = sinc * (0.5 + 0.5 * Math.cos((Math.PI * t) / TAPS));
    total += kernel[k + TAPS];
  }
  const out = new Float32Array(samples.length);
  for (let m = 0; m < out.length; m++) {
    let sum = 0;
    const lo = Math.max(-TAPS, m - samples.length + 1);
    const hi = Math.min(TAPS, m);
    for (let k = lo; k <= hi; k++) sum += kernel[k + TAPS] * samples[m - k];
    out[m] = sum / total;
  }
  return out;
}
