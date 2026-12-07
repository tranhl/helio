/**
 * The page's one AudioContext, shared by the microphone, the metronome and the sound cues.
 * Browsers keep it paused until the page is first clicked or a key is pressed.
 */
import { playCue } from './cues.ts';
import type { CueKind } from './cues.types.ts';
import type { LastCue } from './diagnostics.types.ts';
import { settings } from '../../settings/settings.svelte.ts';
import { watchAudio } from './diagnostics.ts';
import { enabled } from '../env.ts';

let ctx: AudioContext | null = null;
let lastCue: LastCue | null = null;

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
    if (enabled('audioDiagnostics')) watchAudio(context, () => lastCue);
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
 * Plays a sound cue ('success', 'miss', 'tick') at the player's volume: now, or at `when` on the
 * audio clock, to keep time (see sync.ts). Returns a way to call it off before it sounds.
 */
export function cue(kind: CueKind, when = 0): () => void {
  if (ctx) lastCue = { kind, at: Math.max(when, ctx.currentTime) };
  return playCue(ctx, kind, settings.volume, when);
}
