/**
 * Short sound cues. All pure tones between 1.4 and 2.5 kHz: above the band the chord
 * detector listens to and below the one the buzz detector uses, so the mic can't
 * mistake a cue for the guitar. Pure tones can't get louder by adding overtones, so they
 * hold at full strength for most of their length before dying away, and at their loudest
 * they peak just short of the most the speakers take.
 *
 * Each cue is made once, as samples: the echo canceller is told exactly what was played, and
 * tells the app's sounds apart by their samples (see play() and echo.ts).
 */
import type { CueKind, CueTone } from './cues.types.ts';

const CUES: Record<CueKind, CueTone[]> = {
  tick: [{ hz: 1760, at: 0, length: 0.05, gain: 0.82 }],
  success: [
    { hz: 1568, at: 0, length: 0.06, gain: 0.9 },
    { hz: 2093, at: 0.06, length: 0.09, gain: 0.9 },
  ],
  miss: [{ hz: 1480, at: 0, length: 0.22, gain: 0.74 }],
};

const ATTACK = 0.004; // seconds a tone takes to reach full strength
/** How much of a tone it holds at full strength before dying away. */
const HOLD = 0.6;
const SILENT = 1e-4; // the share of its strength a tone rises from and dies away to

/** How far over the slider's curve a cue is played: 12 dB. The curve alone left it 13 dB under its loudest at the slider's default. */
const BOOST = 10 ** (12 / 20);

/**
 * The volume slider (0–1) as a gain. Ears hear loudness on a log scale, so the slider follows
 * a curve whose top end does more than its bottom. A cue is played BOOST over that curve, up
 * to its loudest: it gets there 63% of the way up the slider, and from there up only the notes
 * the app plays get louder. The metronome's click is played at this level too (see metronome.ts).
 */
export const cueLevel = (volume: number) => Math.min(1, BOOST * volume ** 3);

const made = new Map<string, Float32Array>();

/** A cue's samples at its loudest. The same samples each time it's asked for. */
export function cueSound(kind: CueKind, sampleRate: number): Float32Array {
  const key = `${kind} ${sampleRate}`;
  let sound = made.get(key);
  if (sound) return sound;
  const tones = CUES[kind];
  sound = new Float32Array(Math.ceil(Math.max(...tones.map((tone) => tone.at + tone.length)) * sampleRate));
  for (const { hz, at, length, gain } of tones) {
    const from = Math.round(at * sampleRate);
    for (let i = 0; from + i < sound.length && i < length * sampleRate; i++) {
      const t = i / sampleRate;
      const strength = t < ATTACK ? SILENT ** (1 - t / ATTACK) : t < HOLD * length ? 1 : SILENT ** ((t - HOLD * length) / ((1 - HOLD) * length));
      sound[from + i] += gain * strength * Math.sin(2 * Math.PI * hz * t);
    }
  }
  made.set(key, sound);
  return sound;
}
