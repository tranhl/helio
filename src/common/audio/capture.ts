/**
 * Keeps what an echo canceller is given and does, for helioDiagnose() (see diagnostics.ts):
 * set as its `watch`. Nothing is kept unless audio diagnostics are on, and all of it is kept in
 * memory, in fixed amounts: the last 30 s of audio, the last 1000 entries of the log.
 *
 * - The audio. Frames overlap (each is the newest ~0.34 s, every 40 ms), so each one's newest
 *   samples are added where its end says they fall on the audio clock. Audio never given, between
 *   two frames too far apart, is filled with silence and noted. Three channels: the mic as heard,
 *   the same once the app's sounds are taken out of it (each sample as it was the first time it
 *   was given), and the app's sounds as they were played.
 * - The inputs: each sound played and called off, each reset, each frame's end and the delay the
 *   canceller was told to expect, and a frame that doesn't match the audio before it, whole. With
 *   the audio heard, they're all a replay needs (replay.ts).
 * - The log: what the canceller was told and did, and what happened to the audio around it.
 * - How the frames came.
 */
import type { EchoEvent, EchoWatch } from './echo.types.ts';
import type { Cadence, CaptureInput, CaptureLayout, CaptureOptions, LogEntry, Logged, Note, SoundTally } from './capture.types.ts';

const SECONDS = 30;
const ENTRIES = 1000;
const AROUND = 1; // seconds after a sound ends that it may still be heard, and is kept for a replay
const PRUNE = 256; // frames between letting go of inputs older than the audio kept
const CHANGED = 1e-6; // share of the audio's energy a frame may differ by, where it overlaps the audio kept, and still be that audio

export const CHANNELS = ['the microphone as heard', 'the microphone once the app’s sounds are taken out', 'the app’s sounds as played'];

export class EchoCapture implements EchoWatch {
  #sampleRate: number;
  #name: (dry: Float32Array) => string | null;
  #clock: () => number;
  #entries: number;
  #log: LogEntry[] = [];
  /** Each sound by the order it was first played, and its name. */
  #sounds: { dry: Float32Array; name: string }[] = [];
  #ids = new Map<Float32Array, number>();
  #inputs: CaptureInput[] = [];
  /** The audio heard and cleaned, each sample at its place on the audio clock, round and round. */
  #heard: Float32Array;
  #cleaned: Float32Array;
  /** The first sample written, and the one after the last; the newest frame's new samples. */
  #first: number | null = null;
  #written = 0;
  #fresh = { from: 0, to: 0 };
  #gaps: { at: number; samples: number }[] = [];
  #complete = true;
  #latency: number | null | undefined = undefined;
  #frames = 0;
  #lastEnd: number | null = null;
  #frameLength = 0;
  #counts = { total: 0, longest: 0, gaps: 0, backwards: 0, slipped: 0, changed: 0, changedBy: 0 };
  #slipping = false;
  #changing = false;

  constructor(sampleRate: number, { seconds = SECONDS, entries = ENTRIES, name = () => null, clock }: CaptureOptions = {}) {
    this.#sampleRate = sampleRate;
    this.#name = name;
    this.#clock = clock ?? (() => (this.#lastEnd ?? 0) / sampleRate);
    this.#entries = entries;
    this.#heard = new Float32Array(Math.round(seconds * sampleRate));
    this.#cleaned = new Float32Array(this.#heard.length);
  }

  event(event: EchoEvent): void {
    if (event.kind === 'reset') {
      this.#inputs.push({ kind: 'reset' });
      this.#note(event);
      return;
    }
    const sound = this.#id(event.dry);
    if (event.kind === 'played') this.#inputs.push({ kind: 'played', sound, at: event.at, level: event.level });
    if (event.kind === 'calledOff') {
      // Called off once it was over: nothing changed.
      if (event.now * this.#sampleRate >= event.at * this.#sampleRate + event.dry.length) return;
      this.#inputs.push({ kind: 'calledOff', sound, at: event.at, now: event.now });
    }
    const { dry: _, ...rest } = event;
    this.#note({ ...rest, sound: this.#sounds[sound].name } as Logged);
  }

  given(samples: Float32Array, end: number, latency: number | null): void {
    const from = end - samples.length;
    if (latency !== this.#latency) this.#note({ kind: 'latency', seconds: latency });
    this.#latency = latency;
    this.#count(samples.length, end);
    // A frame that doesn't match the audio kept where they overlap can't be cut from it: it's kept whole.
    // One that all but matches is the same audio, changed a little in the reading (see samplesOn in listener.ts): far
    // less than a slip changes it, even one that only a few of its samples show.
    const apart = this.#first === null ? 0 : this.#apart(samples, from);
    const slipped = apart > CHANGED;
    const changed = apart > 0 && !slipped;
    if (slipped && !this.#slipping) this.#note({ kind: 'slipped' });
    if (changed && !this.#changing) this.#note({ kind: 'changed', share: apart });
    if (slipped) this.#counts.slipped++;
    if (changed) this.#counts.changed++;
    if (changed) this.#counts.changedBy = Math.max(this.#counts.changedBy, apart);
    this.#slipping = slipped;
    this.#changing = changed;
    this.#inputs.push({ kind: 'frame', end, length: samples.length, latency, ...(slipped && { samples: toBase64(samples) }) });

    if (this.#first === null) {
      this.#first = from;
      this.#written = from;
    }
    if (from > this.#written) {
      const missed = from - this.#written;
      this.#gaps.push({ at: this.#written, samples: missed });
      this.#note({ kind: 'gap', seconds: missed / this.#sampleRate });
      this.#write(this.#heard, this.#written, null, 0, Math.min(missed, this.#heard.length));
      this.#write(this.#cleaned, this.#written, null, 0, Math.min(missed, this.#heard.length));
      this.#written = from;
    }
    this.#fresh = { from: Math.max(from, Math.min(this.#written, end)), to: end };
    this.#write(this.#heard, this.#fresh.from, samples, this.#fresh.from - from, end - this.#fresh.from);
    this.#written = Math.max(this.#written, end);
    if (this.#frames % PRUNE === 0) this.#prune();
  }

  cleaned(samples: Float32Array, end: number): void {
    const from = end - samples.length;
    this.#write(this.#cleaned, this.#fresh.from, samples, this.#fresh.from - from, this.#fresh.to - this.#fresh.from);
  }

  /** What happened to the audio outside the canceller. */
  note(note: Note): void {
    this.#note(note);
  }

  /** The log, oldest first. */
  get log(): LogEntry[] {
    return [...this.#log];
  }

  get cadence(): Cadence {
    const intervals = Math.max(1, this.#frames - 1);
    return {
      frames: this.#frames,
      meanInterval: this.#counts.total / intervals / this.#sampleRate,
      longestInterval: this.#counts.longest / this.#sampleRate,
      frameLength: this.#frameLength / this.#sampleRate,
      gaps: this.#counts.gaps,
      backwards: this.#counts.backwards,
      slipped: this.#counts.slipped,
      changed: this.#counts.changed,
      changedBy: this.#counts.changedBy,
    };
  }

  /** A sound's name, as the log and the layout give it. */
  nameOf(dry: Float32Array): string {
    return this.#sounds[this.#id(dry)].name;
  }

  /** The audio kept, its three channels (see CHANNELS), and how it's laid out. */
  take(): { layout: CaptureLayout; channels: Float32Array[] } {
    this.#prune();
    const sr = this.#sampleRate;
    const start = Math.max(this.#first ?? 0, this.#written - this.#heard.length);
    const length = this.#written - start;
    const played = new Float32Array(length);
    const cut = new Map<string, number>();
    for (const input of this.#inputs) if (input.kind === 'calledOff') cut.set(`${input.sound} ${input.at}`, input.now);
    for (const input of this.#inputs) {
      if (input.kind !== 'played') continue;
      const { dry } = this.#sounds[input.sound];
      const begins = Math.floor(input.at * sr);
      const ends = Math.min(begins + dry.length, Math.floor((cut.get(`${input.sound} ${input.at}`) ?? Infinity) * sr));
      for (let i = Math.max(begins, start); i < Math.min(ends, start + length); i++) played[i - start] += input.level * dry[i - begins];
    }
    return {
      layout: {
        sampleRate: sr,
        start,
        length,
        channels: CHANNELS,
        gaps: this.#gaps.filter((gap) => gap.at + gap.samples > start),
        complete: this.#complete,
        sounds: this.#sounds.map(({ dry, name }) => ({ name, samples: toBase64(dry) })),
        inputs: [...this.#inputs],
      },
      channels: [this.#read(this.#heard, start, length), this.#read(this.#cleaned, start, length), played],
    };
  }

  #note(logged: Logged): void {
    this.#log.push({ t: this.#clock(), ...logged });
    if (this.#log.length > this.#entries) this.#log.shift();
  }

  #id(dry: Float32Array): number {
    let id = this.#ids.get(dry);
    if (id === undefined) {
      id = this.#sounds.length;
      const name = this.#name(dry) ?? `sound ${id + 1}`;
      this.#sounds.push({ dry, name: this.#sounds.some((s) => s.name === name) ? `${name} (${id + 1})` : name });
      this.#ids.set(dry, id);
    }
    return id;
  }

  #count(length: number, end: number): void {
    this.#frames++;
    this.#frameLength = length;
    if (this.#lastEnd !== null) {
      const interval = end - this.#lastEnd;
      this.#counts.total += interval;
      this.#counts.longest = Math.max(this.#counts.longest, interval);
      if (interval > length) this.#counts.gaps++;
      if (interval < 0) this.#counts.backwards++;
    }
    this.#lastEnd = end;
  }

  /** How far a frame from sample `from` on is from the audio kept, where they overlap: the share of that audio's energy the two differ by. */
  #apart(samples: Float32Array, from: number): number {
    const start = Math.max(from, this.#first ?? from, this.#written - this.#heard.length);
    const end = Math.min(from + samples.length, this.#written);
    let energy = 0;
    let apart = 0;
    for (let i = start; i < end; i++) {
      const kept = this.#heard[place(i, this.#heard.length)];
      energy += kept * kept;
      apart += (samples[i - from] - kept) ** 2;
    }
    return apart === 0 ? 0 : apart / energy;
  }

  /** `count` samples into a ring from sample `at` on the audio clock: from `samples` at `offset`, or silence. */
  #write(ring: Float32Array, at: number, samples: Float32Array | null, offset: number, count: number): void {
    for (let i = 0; i < count; i++) ring[place(at + i, ring.length)] = samples ? samples[offset + i] : 0;
  }

  #read(ring: Float32Array, start: number, length: number): Float32Array {
    return Float32Array.from({ length }, (_, i) => ring[place(start + i, ring.length)]);
  }

  /** Lets go of the inputs from before the audio kept: frames not all in it, and sounds over by then. */
  #prune(): void {
    const from = this.#written - this.#heard.length;
    const sr = this.#sampleRate;
    let framed = false;
    this.#inputs = this.#inputs.filter((input) => {
      if (input.kind === 'frame') {
        const kept = input.end - input.length >= from;
        if (!kept) this.#complete = false;
        framed ||= kept;
        return kept;
      }
      if (input.kind === 'reset') return framed;
      return (input.at + AROUND) * sr + this.#sounds[input.sound].dry.length > from;
    });
  }
}

/** Where sample `at` on the audio clock (which starts before 0 when the mic starts with the audio) is kept in a ring. */
const place = (at: number, size: number) => ((at % size) + size) % size;

/** Counts what the log says of each sound. */
export function tally(log: LogEntry[]): SoundTally[] {
  const sounds = new Map<string, SoundTally & { explaining: number[] }>();
  const of = (sound: string) => {
    let t = sounds.get(sound);
    if (!t) {
      t = { sound, played: 0, searched: 0, found: 0, late: 0, bestMissed: null, needed: null, kept: 0, heard: 0, clear: 0, unseen: 0, forgotten: 0, explained: null, delay: null, explaining: [] };
      sounds.set(sound, t);
    }
    return t;
  };
  for (const entry of log) {
    if (!('sound' in entry)) continue;
    const t = of(entry.sound);
    switch (entry.kind) {
      case 'played':
        t.played++;
        break;
      case 'searched':
        t.searched++;
        if (entry.search.found) t.found++;
        else t.bestMissed = Math.max(t.bestMissed ?? 0, entry.search.explained);
        t.needed = entry.search.needed;
        break;
      case 'late':
        t.late++;
        break;
      case 'kept':
        t.kept++;
        t.delay = entry.delay;
        break;
      case 'heard':
        t.heard++;
        if (entry.hearing.clear) t.clear++;
        t.explaining.push(entry.hearing.explained);
        t.delay = entry.hearing.delay;
        break;
      case 'unseen':
        t.unseen++;
        break;
      case 'forgotten':
        t.forgotten++;
        break;
    }
  }
  return [...sounds.values()].map(({ explaining, ...t }) => ({
    ...t,
    explained: explaining.length ? explaining.reduce((a, b) => a + b, 0) / explaining.length : null,
  }));
}

/** Samples as 32-bit floats, little-endian, in base64: as CapturedSound keeps them. */
export function toBase64(samples: Float32Array): string {
  const bytes = new Uint8Array(4 * samples.length);
  const view = new DataView(bytes.buffer);
  samples.forEach((v, i) => view.setFloat32(4 * i, v, true));
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

export function fromBase64(text: string): Float32Array {
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Float32Array.from({ length: bytes.length / 4 }, (_, i) => view.getFloat32(4 * i, true));
}
