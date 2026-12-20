/**
 * Where the app's sounds will next arrive in the microphone's audio, and how sure that is.
 *
 * Every sound takes the same path to the mic, so their delays move together: the path's delay
 * shifts when the player or the laptop moves, and drifts when the speakers and the mic keep
 * their own clocks. Each sound also has an offset of its own, set by where its echo happened
 * to be cut when it was first kept.
 *
 * A Kalman filter holds all of it: the path's shift, its drift, and each sound's offset, with
 * how well each is known and how their errors hang together. It's the constant-velocity filter
 * used to track a clock's offset and skew, with the sounds' offsets added to its state as
 * landmarks are in SLAM. A hearing measures shift + offset, and counts for as much as it's
 * sure. Between hearings the shift is carried on by the drift, and the doubt grows: with the
 * time, for a drift that's known roughly, and faster for one that may have wandered since.
 *
 * That doubt is what the canceller looks either side by (a validation gate). A drift known to
 * a few parts per million puts a sound a second from now within a sample, and one ten minutes
 * from now anywhere within milliseconds: carried on without the doubt, it's looked for where
 * it isn't (see echo.ts).
 */
const DRIFTS = 300e-6; // how fast the delay may be drifting, before anything is known of it: two clocks are within a few hundred parts per million
const WALK = 4e-6; // seconds the delay wanders by in a second, drift apart; it grows with the square root of the time
const WANDER = 4e-8; // how far the drift wanders in a second, likewise: a part per million in ten minutes
const GATE = 3; // how many times the doubt a sound is looked for either side, and beyond which one found clearly is a step in the path

/** The constants above, by name: for diagnostics. */
export const PATH_TUNING = { DRIFTS, WALK, WANDER, GATE };

/** Tracks the delay of the sounds given to it as keys. Times and delays are in samples; the drift in samples a second. */
export class PathTracker<Key> {
  #sampleRate: number;
  #at: number | null = null; // when the state is of; null until a sound is placed
  #x: number[] = [0, 0]; // the path's shift, its drift, then each sound's offset
  #P: number[][] = []; // how unsure each is, and how their errors hang together
  #index = new Map<Key, number>();

  constructor(sampleRate: number) {
    this.#sampleRate = sampleRate;
    this.reset();
  }

  /** Forgets everything. */
  reset(): void {
    this.#at = null;
    this.#x = [0, 0];
    this.#P = [
      [0, 0],
      [0, (DRIFTS * this.#sampleRate) ** 2],
    ];
    this.#index.clear();
  }

  knows(key: Key): boolean {
    return this.#index.has(key);
  }

  /** How fast the delay is growing. */
  get drift(): number {
    return this.#x[1];
  }

  /** A sound's delay when played at `at` (as last heard, if no time is given); null for one that hasn't been placed. */
  place(key: Key, at = this.#at ?? 0): number | null {
    const i = this.#index.get(key);
    if (i === undefined || this.#at === null) return null;
    return this.#x[0] + (this.#x[1] * (at - this.#at)) / this.#sampleRate + this.#x[i];
  }

  /** How far either side of there it may be; infinite for one that hasn't been placed. */
  doubt(key: Key, at: number): number {
    const i = this.#index.get(key);
    if (i === undefined || this.#at === null) return Infinity;
    const seconds = (at - this.#at) / this.#sampleRate;
    const h = this.#row(i, seconds);
    return GATE * Math.sqrt(Math.max(0, dot(h, this.#times(h)) + this.#wandered(seconds)[0]));
  }

  /**
   * Places a sound where it's just been found, to within `sure` samples, with nothing to say
   * where it was expected: its offset is set by it, and nothing is learned of the path.
   */
  anchor(key: Key, at: number, delay: number, sure: number): void {
    this.#remove(key);
    this.#at ??= at;
    const h = this.#row(null, this.#advance(at));
    const Ph = this.#times(h);
    // What the offset is out by is what the shift is out by now, the other way, and the hearing's own error.
    for (const [j, row] of this.#P.entries()) row.push(-Ph[j]);
    this.#P.push([...Ph.map((v) => -v), dot(h, Ph) + sure ** 2]);
    this.#index.set(key, this.#x.length);
    this.#x.push(delay - dot(h, this.#x));
  }

  /**
   * A hearing of a sound that's been placed: played at `at`, heard `delay` after, to within
   * `sure` samples. One far outside the doubt is a step in the path, and the shift is taken
   * from it.
   */
  heard(key: Key, at: number, delay: number, sure: number): void {
    const i = this.#index.get(key);
    if (i === undefined) return;
    const h = this.#row(i, this.#advance(at));
    const off = delay - dot(h, this.#x);
    let Ph = this.#times(h);
    let spread = dot(h, Ph) + sure ** 2;
    if (off ** 2 > GATE ** 2 * spread) {
      this.#P[0][0] += off ** 2;
      Ph = this.#times(h);
      spread += off ** 2;
    }
    for (let j = 0; j < this.#x.length; j++) {
      this.#x[j] += (Ph[j] * off) / spread;
      for (let k = 0; k < this.#x.length; k++) this.#P[j][k] -= (Ph[j] * Ph[k]) / spread;
    }
  }

  /** Forgets a sound; with the last one, the path too. */
  drop(key: Key): void {
    this.#remove(key);
    if (this.#index.size === 0) this.reset();
  }

  #remove(key: Key): void {
    const i = this.#index.get(key);
    if (i === undefined) return;
    this.#x.splice(i, 1);
    this.#P.splice(i, 1);
    for (const row of this.#P) row.splice(i, 1);
    this.#index.delete(key);
    for (const [other, j] of this.#index) if (j > i) this.#index.set(other, j - 1);
  }

  /** What a hearing of sound `i` measures, `seconds` from when the state is of: the shift, carried on by the drift, and its offset. */
  #row(i: number | null, seconds: number): number[] {
    const h = this.#x.map(() => 0);
    h[0] = 1;
    h[1] = seconds;
    if (i !== null) h[i] = 1;
    return h;
  }

  #times(h: number[]): number[] {
    return this.#P.map((row) => dot(row, h));
  }

  /** What `seconds` of wandering adds to the doubt: of the shift, of the shift with the drift, and of the drift. */
  #wandered(seconds: number): [number, number, number] {
    if (seconds <= 0) return [0, 0, 0];
    const walk = (WALK * this.#sampleRate) ** 2;
    const wander = (WANDER * this.#sampleRate) ** 2;
    return [walk * seconds + (wander * seconds ** 3) / 3, (wander * seconds ** 2) / 2, wander * seconds];
  }

  /**
   * Brings the state on to `at`. A sound played before the state's time is measured from where
   * it is: returns the seconds back to it, 0 otherwise.
   */
  #advance(at: number): number {
    const seconds = (at - this.#at!) / this.#sampleRate;
    if (seconds <= 0) return seconds;
    const P = this.#P;
    this.#x[0] += this.#x[1] * seconds;
    for (const row of P) row[0] += seconds * row[1];
    for (let k = 0; k < P.length; k++) P[0][k] += seconds * P[1][k];
    const [shift, both, drift] = this.#wandered(seconds);
    P[0][0] += shift;
    P[0][1] += both;
    P[1][0] += both;
    P[1][1] += drift;
    this.#at = at;
    return 0;
  }
}

const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);
