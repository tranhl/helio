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
 * is still found where it has drifted to. How well that's known is kept too (see path.ts):
 * the longer since a sound was heard, the further either side it's looked for, and one that
 * isn't where it should stand clear is looked for further off before it's taken as missing.
 *
 * An echo is only learned from a hearing it all but explains, so the guitar played over a
 * click isn't learned as part of it, and an echo that stops arriving (headphones plugged in)
 * is forgotten.
 */
import { fft } from './fft.ts';
import { PATH_TUNING, PathTracker } from './path.ts';
import type { Echo, EchoState, EchoStats, EchoWatch, Fit, Sounding } from './echo.types.ts';

const LEAD = 0.005; // seconds kept before a sound arrives: where it's first found is only close
const TAIL = 0.1; // seconds of the room's answer kept after it ends
const HEAD = 0.03; // seconds of an echo's start it's lined up by: the sound straight from the speakers
const REACH = 0.001; // seconds either side of where it's expected that an echo is looked for, at the least…
const WIDE = 0.02; // …and at the most: one that may be further off is found afresh
const JITTER = 20e-6; // seconds a sound heard clearly may be out by from one hearing to the next: about a sample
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
const GAIN = 0.2; // how far the loudness follows each clear hearing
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
export const TUNING = { LEAD, TAIL, HEAD, REACH, WIDE, JITTER, NEAR, SEARCH, AROUND, FOUND, STANDS_OUT, CLEAN, KEEP, CLEAR, FOLLOW, QUIET, NOISE, GAIN, LATE, GONE, TIE, TIES, ALIKE, THERE, LOST, TAPS, SURE, ...PATH_TUNING };

/** An echo not heard yet, or forgotten. */
const UNHEARD: Omit<Echo, 'dry'> = { shape: null, heard: 0, rival: null, gain: 1, noise: 0, there: 1, at: 0, missing: 0 };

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
  #wide: number;
  #jitter: number;
  #echoes = new Map<Float32Array, Echo>();
  #sounding: Sounding[] = [];
  #path: PathTracker<Echo>; // where each sound arrives, and how sure that is
  #end: number | null = null; // where the last frame ended, and how far on from the one before
  #hop = 0;

  constructor(sampleRate: number) {
    this.#sampleRate = sampleRate;
    this.#lead = Math.round(LEAD * sampleRate);
    this.#tail = Math.round(TAIL * sampleRate);
    this.#head = Math.round(HEAD * sampleRate);
    this.#reach = Math.round(REACH * sampleRate);
    this.#wide = Math.round(WIDE * sampleRate);
    this.#jitter = JITTER * sampleRate;
    this.#path = new PathTracker(sampleRate);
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
    this.#path.reset();
    this.watch?.event({ kind: 'reset' });
  }

  /** What it knows now: for diagnostics. */
  state(): EchoState {
    const sr = this.#sampleRate;
    return {
      latency: this.latency,
      driftPpm: (this.#path.drift / sr) * 1e6,
      stats: { ...this.stats },
      sounds: [...this.#echoes.values()].map((e) => ({
        dry: e.dry,
        learned: e.shape !== null,
        heard: e.heard,
        delay: this.#path.knows(e) ? (this.#path.place(e)! + this.#lead) / sr : null,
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
      if (e && e.shape && e.heard >= SURE && e.there >= LOST && (!best || e.heard > best.heard)) best = e;
    }
    const delay = best && this.#path.place(best);
    return delay == null ? null : (delay + this.#lead) / this.#sampleRate;
  }

  /**
   * Takes the app's sounds out of the newest audio, in place. `end` is the sample on the audio
   * clock just after its last: the same audio must come with the same count each time, so a
   * frame that overlaps the last one ends exactly as many samples later as it has new ones.
   */
  clean(samples: Float32Array, end: number): void {
    const start = end - samples.length;
    this.#hop = this.#end === null ? 0 : Math.max(0, Math.min(samples.length, end - this.#end));
    this.#end = end;
    this.watch?.given(samples, end, this.latency);
    this.#sounding = this.#sounding.filter((s) => this.#hear(samples, start, s));
    this.watch?.cleaned(samples, end);
  }

  /** One sound in the newest audio; false once it's behind it. */
  #hear(samples: Float32Array, start: number, s: Sounding): boolean {
    const end = start + samples.length;
    const e = s.echo;
    const span = this.#lead + e.dry.length + this.#tail;
    // Looked for as far either side as it may be: at the most, as far as a frame has room for with the next still holding it.
    const room = Math.max(this.#reach, Math.min(this.#wide, Math.floor((samples.length - span) / 2) - this.#hop - TAPS - 2));
    const margin = room + TAPS + 2;
    // Still to come. How sure its place is waits till it's due: a run's clicks are all played up front, and
    // until a few are heard nothing is known of the drift as far ahead as its last.
    const expected = e.shape ? this.#path.place(e, s.at) : null;
    if (expected !== null && s.at + expected - margin >= end) return true;
    // Unheard for so long that it may be further off than it's looked for: found afresh, as it first was.
    if (e.shape && this.#path.doubt(e, s.at) > this.#wide) this.#forget(e);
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
    const delay = this.#path.place(e, s.at);
    if (delay === null) return false;
    const from = s.at + delay;
    const reach = Math.min(room, Math.max(this.#reach, Math.ceil(this.#path.doubt(e, s.at))));
    if (from - margin >= end) return true; // found just now, and still to come
    if (!s.settled && from + span + margin <= end) {
      if (from - margin < start) {
        // Never seen whole.
        this.watch?.event({ kind: 'unseen', dry: e.dry, at: s.at / this.#sampleRate });
        return false;
      }
      if (e.shape) this.#settle(samples, start, s, from, reach, room);
      else this.#keep(samples, start, s, from);
    } else if (e.shape && e.there >= LOST && reach === this.#reach && !s.out && !s.settled) {
      // Arriving, and it's known where: taken out as expected.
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

  /** Forgets one sound's echo. */
  #forget(e: Echo): void {
    Object.assign(e, UNHEARD);
    this.#path.drop(e);
  }

  /** Where a sound not yet heard may arrive, in samples after it's played. */
  #search(e: Echo, s: Sounding, length: number): [number, number] {
    const sr = this.#sampleRate;
    let lo = SEARCH[0] * sr;
    let hi = SEARCH[1] * sr;
    const known = this.#path.knows(e) ? e : [...this.#echoes.values()].find((o) => this.#path.doubt(o, s.at) <= this.#wide);
    if (known) {
      const arrives = this.#path.place(known, s.at)! + this.#lead;
      const near = Math.max(NEAR * sr, this.#path.doubt(known, s.at));
      [lo, hi] = [arrives - near, arrives + near];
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
    this.#path.anchor(e, s.at, start + first + best - this.#lead - s.at, this.#lead);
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
    this.#path.anchor(e, s.at, whole - s.at, this.#jitter);
    e.gain = 1;
    e.noise = 0;
    e.there = 1;
    e.at = s.at;
    e.missing = 0;
    s.settled = true;
    this.stats.learned++;
    this.watch?.event({ kind: 'kept', dry: e.dry, at: s.at / this.#sampleRate, delay: (whole - s.at + this.#lead) / this.#sampleRate });
  }

  /**
   * A sound heard whole: lined up with its echo, taken out as heard, and learned from if the
   * echo all but explains it. It's looked for `reach` samples either side of `from`, and up to
   * `room` if it should stand clear there and doesn't.
   */
  #settle(samples: Float32Array, start: number, s: Sounding, from: number, reach: number, room: number): void {
    const e = s.echo;
    const shape = e.shape!;
    const expected = s.level * e.gain;
    /** It stands clear of everything else there. */
    const clearly = (fit: Fit) => fit.gain > 0 && fit.explained >= CLEAR;
    /** Loud enough to stand out there. */
    const standsOut = (fit: Fit) => expected ** 2 * fit.shapeEnergy > 0.25 * fit.energy;
    let fit = this.#fit(samples, start, shape, from, reach);
    if (!clearly(fit) && reach < room && (standsOut(fit) || e.there < LOST)) {
      // It should stand clear where it's expected and doesn't, or has been lost: it may have moved.
      const wider = this.#fit(samples, start, shape, from, room);
      if (clearly(wider)) fit = wider;
    }
    // Expected, loud enough to stand out there, and not half of it there: it's missing.
    const missing = standsOut(fit) && fit.gain < 0.5 * expected;
    e.missing = missing ? e.missing + 1 : fit.gain >= 0.5 * expected ? 0 : e.missing;
    if (e.missing >= GONE) {
      // Gone from where it was: the speakers or the path to the mic have changed, and no sound is where it was.
      this.stats.missing++;
      this.watch?.event({ kind: 'forgotten', dry: e.dry, at: s.at / this.#sampleRate });
      this.reset();
      s.settled = true;
      return;
    }
    const clear = clearly(fit);
    let off = 0;
    if (clear) {
      // It is where it's found, as loud as it's found.
      off = fit.start - from;
      e.there = 1;
      e.noise += NOISE * ((fit.gain / expected - 1) ** 2 - e.noise);
      e.gain += GAIN * (fit.gain / s.level - e.gain);
      this.#path.heard(e, s.at, fit.start - s.at, this.#jitter);
    } else if (reach === this.#reach) {
      // Under the guitar the best match may be the guitar. So it isn't looked for: where it's
      // expected, the echo's own slope says which way it's off, and that's a hearing too, the
      // less sure the more the guitar has been in its way.
      const near = this.#near(samples, start, shape, from, expected);
      const over = near.gain - 1;
      e.noise += NOISE * (over ** 2 - e.noise);
      // Hearing after hearing it should be there, as loud as expected. Once it mostly isn't,
      // it has moved or gone: it's left alone until it's next heard clearly.
      e.there += (THERE / (1 + e.noise)) * (Math.max(-1, Math.min(2, near.gain)) - e.there);
      const follow = e.there < LOST ? 0 : FOLLOW / (1 + e.noise / QUIET);
      if (follow > 0 && Number.isFinite(near.loose)) {
        this.#path.heard(e, s.at, from - s.at + Math.max(-1, Math.min(1, near.off)), Math.hypot(this.#jitter, Math.sqrt(e.noise * near.loose)));
        off = this.#path.place(e, s.at)! - (from - s.at);
      }
      e.gain *= 1 + 0.5 * follow * Math.max(-0.5, Math.min(0.5, over));
    }
    // Otherwise it's too unsure where it is to tell anything of it from under the guitar.
    e.at = s.at;
    s.from = Math.floor(from + off);
    s.out = clear || (reach === this.#reach && e.there >= LOST) ? scaled(delayed(shape, from + off - s.from), s.level * e.gain) : null;
    s.settled = true;
    this.stats.settled++;
    this.watch?.event({
      kind: 'heard',
      dry: e.dry,
      hearing: {
        at: s.at / this.#sampleRate,
        length: e.dry.length / this.#sampleRate,
        explained: fit.explained,
        clear,
        off,
        loud: fit.gain / expected,
        delay: (from + off - s.at + this.#lead) / this.#sampleRate,
        driftPpm: (this.#path.drift / this.#sampleRate) * 1e6,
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
      const rival = e.rival && this.#fit(samples, start, e.rival, from, this.#reach);
      if (e.rival && rival && rival.gain > 0 && 1 - rival.explained < CLEAN) {
        const heard = scaled(this.#taken(samples, start, rival.start, shape.length), 1 / rival.gain);
        e.shape = e.rival.map((v, i) => (v + heard[i]) / 2);
        e.heard = 2;
        e.rival = null;
        this.#path.anchor(e, s.at, rival.start - s.at, this.#jitter);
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
   * against a sample late (the early-late gate of a delay-locked loop). `loose` is how much
   * that's out by, in samples squared, for each part of the echo's own sound that something
   * else makes there (see Echo's `noise`): less, the sharper the shape.
   */
  #near(samples: Float32Array, start: number, shape: Float32Array, from: number, expected: number): { gain: number; off: number; loose: number } {
    const head = Math.min(shape.length, this.#head);
    const whole = Math.floor(from);
    const lined = delayed(shape.subarray(0, head + TAPS), from - whole).subarray(0, head);
    const base = whole - start;
    let [on, early, late, own, next, after] = [0, 0, 0, 0, 0, 0];
    for (let m = 0; m < head; m++) {
      on += lined[m] * samples[base + m];
      early += lined[m] * samples[base + m - 1];
      late += lined[m] * samples[base + m + 1];
      own += lined[m] * lined[m];
      if (m + 1 < head) next += lined[m] * lined[m + 1];
      if (m + 2 < head) after += lined[m] * lined[m + 2];
    }
    if (own <= 0 || own === next) return { gain: 0, off: 0, loose: Infinity };
    return { gain: on / own / expected, off: (late - early) / (4 * expected * (own - next)), loose: (own * (own - after)) / (8 * (own - next) ** 2) };
  }

  /** `length` samples of the audio from `from`, which needn't be a whole sample. */
  #taken(samples: Float32Array, start: number, from: number, length: number): Float32Array {
    const whole = Math.floor(from);
    const around = samples.subarray(whole - start - TAPS, whole - start + length + TAPS);
    return delayed(around, whole - from).subarray(TAPS, TAPS + length);
  }

  /**
   * Lines a shape up with the audio within `reach` samples of `from`: where it matches best,
   * to a fraction of a sample, by its head; then how loud it is there and how much of the audio
   * it explains, over all of it. A sound that's nearly a pure tone matches almost as well a
   * wave early or late, so each near-tie is tried, and the one that explains most of the audio
   * is kept.
   */
  #fit(samples: Float32Array, start: number, shape: Float32Array, from: number, reach: number): Fit {
    const head = Math.min(shape.length, this.#head);
    const sure = reach === this.#reach; // it's about where it's expected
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
    const sums = sure
      ? matches(from, Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach))
      : across(samples, Math.floor(from) - reach - start, 2 * reach + 1, delayed(shape.subarray(0, head + TAPS), from - Math.floor(from)).subarray(0, head));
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
    // wave's difference in how much is explained is less than the room's noise makes. Where
    // it's expected only roughly, the one that explains most.
    const explained = Math.max(...fits.map((fit) => fit.explained));
    const best = fits.filter((fit) => fit.explained >= explained - (sure ? ALIKE : 0)).sort((a, b) => Math.abs(a.start - from) - Math.abs(b.start - from))[0];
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

/** A shape against the audio at each of `lags` samples on from `first`: the sum of their products, by FFT. */
function across(samples: Float32Array, first: number, lags: number, shape: Float32Array): number[] {
  const size = 2 ** Math.ceil(Math.log2(lags + shape.length));
  const [xr, xi, dr, di] = [0, 1, 2, 3].map(() => new Float64Array(size));
  for (let i = 0; i < lags + shape.length && first + i < samples.length; i++) xr[i] = samples[first + i];
  dr.set(shape);
  fft(xr, xi);
  fft(dr, di);
  for (let k = 0; k < size; k++) {
    [xr[k], xi[k]] = [xr[k] * dr[k] + xi[k] * di[k], xi[k] * dr[k] - xr[k] * di[k]];
  }
  fft(xi, xr); // the inverse, by swapping the parts
  return Array.from({ length: lags }, (_, l) => xr[l] / size);
}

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
