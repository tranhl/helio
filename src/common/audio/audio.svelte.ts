/**
 * The page's one AudioContext, shared by the microphone, the metronome and the sound cues.
 * Browsers keep it paused until the page is first clicked or a key is pressed.
 */
import { cueLevel, cueSound } from './cues.ts';
import { EchoCanceller } from './echo.ts';
import type { CueKind } from './cues.types.ts';
import type { LastCue } from './diagnostics.types.ts';
import type { Play } from './audio.types.ts';
import { settings } from '../../settings/settings.svelte.ts';
import { watchAudio } from './diagnostics.ts';
import { enabled } from '../env.ts';

let ctx: AudioContext | null = null;
let lastCue: LastCue | null = null;
let canceller: EchoCanceller | null = null;
const buffers = new WeakMap<Float32Array, AudioBuffer>();

/** Whether the audio is running (not waiting for a click). */
export const audio = $state({ running: false });

/** The AudioContext, created on first use, and asked to run. */
export function ensureAudio(): AudioContext {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const context = new AudioCtx({ latencyHint: 'interactive' });
    context.addEventListener?.('statechange', () => (audio.running = context.state === 'running'));
    audio.running = context.state === 'running';
    ctx = context;
    canceller = new EchoCanceller(context.sampleRate);
    if (enabled('audioDiagnostics')) watchAudio(context, canceller, () => lastCue);
  }
  resumeAudio();
  return ctx;
}

/** The AudioContext, or null before anything needed it. */
export const audioContext = () => ctx;

/** Asks a paused context to run (it only will after a click or key press). */
export function resumeAudio() {
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
}

/**
 * Plays a sound: its samples, at `level`, now or at `when` on the audio clock. Every sound the
 * app makes that the microphone might hear is played here, so the echo canceller is told of it
 * and can take it out of what the mic hears (see echo.ts). Returns a way to call it off.
 */
export const play: Play = (sound, level, when = 0) => {
  const context = ctx;
  if (!context || !canceller || level <= 0 || sound.length === 0) return () => {};
  // A quarter into a sample: wherever a browser starts a sound that isn't on a whole one, it starts each of these the same.
  const at = (Math.ceil(Math.max(when, context.currentTime + 0.005) * context.sampleRate) + 0.25) / context.sampleRate;
  let buffer = buffers.get(sound);
  if (!buffer) {
    buffer = context.createBuffer(1, sound.length, context.sampleRate);
    buffer.getChannelData(0).set(sound);
    buffers.set(sound, buffer);
  }
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  gain.gain.value = level;
  source.connect(gain).connect(context.destination);
  source.start(at);
  const unheard = canceller.played(sound, at, level);
  return () => {
    gain.disconnect();
    unheard(context.currentTime);
  };
};

/**
 * Plays a sound cue ('success', 'miss', 'tick') at the player's volume: now, or at `when` on the
 * audio clock, to keep time (see sync.ts). Returns a way to call it off before it sounds.
 */
export function cue(kind: CueKind, when = 0): () => void {
  if (!ctx) return () => {};
  lastCue = { kind, at: Math.max(when, ctx.currentTime) };
  return play(cueSound(kind, ctx.sampleRate), cueLevel(settings.volume), when);
}

/**
 * Takes the app's own sounds out of audio the microphone has just heard, in place (see
 * EchoCanceller.clean). `inputLatency` is the microphone's, in seconds.
 */
export function unecho(samples: Float32Array, end: number, inputLatency: number): void {
  if (!ctx || !canceller) return;
  canceller.latency = (ctx.outputLatency || ctx.baseLatency || 0) + inputLatency;
  canceller.clean(samples, end);
}

/**
 * Seconds from one of these sounds being played to the microphone's audio having it, measured
 * from the mic itself (see EchoCanceller.arrival); null while none of them has been heard back.
 */
export function arrivalOf(sounds: Float32Array[]): number | null {
  return canceller?.arrival(sounds) ?? null;
}

/** Forgets what the microphone hears of the app's sounds: the microphone changed, or some of its audio was missed. */
export function forgetEchoes(): void {
  canceller?.reset();
}
