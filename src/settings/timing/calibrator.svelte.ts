/**
 * Setting the timing offset by playing, as it runs (see calibration.ts for the sums): the
 * metronome plays, the player picks a note on every click, and the offset in Settings follows
 * where the picks land, pick by pick, until Stop or the last click. Each pick is heard as a
 * run's notes are (see NoteTimer), and timed by the latency the browser reports alone, so that
 * where the picks land is what that figure leaves out. Of the sounds around a click the loudest
 * is its pick (see pickOffsets).
 *
 * While it runs the microphone's frames come here and not to the view under Settings (see
 * app/frames.ts), and whatever was running there is stopped first (see onStart): two clicks
 * never sound at once.
 */
import { ensureAudio, play } from '../../common/audio/audio.svelte.ts';
import { reportedLatency } from '../../common/audio/latency.ts';
import { mic } from '../../common/audio/mic.svelte.ts';
import { ONSET_THRESHOLD } from '../../common/audio/listener.ts';
import { NoteTimer, PITCH_READY, planRun } from '../../today/timing.ts';
import { Metronome } from '../../rhythm/metronome.ts';
import { settings, updateSettings } from '../settings.svelte.ts';
import { CALIBRATION_BPM, CALIBRATION_CLICKS, offsetFromPicks, pickOffsets } from './calibration.ts';
import type { Click } from '../../rhythm/metronome.types.ts';
import type { Frame } from '../../common/audio/listener.types.ts';
import type { CalibratorRun } from './calibrator.types.ts';

const LEAD_IN = 0.3; // seconds from Calibrate to the first click, as for a run
const BEAT = 60 / CALIBRATION_BPM;
/**
 * Seconds from the first click to the end: a whole beat after the last click, since through
 * wireless headphones a pick can reach the app 600 ms late, and then long enough to hear it out.
 */
const LENGTH = CALIBRATION_CLICKS * BEAT + PITCH_READY;

class Calibrator {
  running = $state(false);
  status = $state('');
  /** Clicks a pick has been heard on, so far. */
  picks = $state(0);
  downbeat = $state<number | null>(null); // for end-to-end tests: when (performance.now()) a note picked on the first click reaches the analyser, by the browser's latency

  /** Told as a calibration starts, to stop whatever else was running (see App.svelte). */
  onStart: () => void = () => {};

  #run: CalibratorRun | null = null;
  #starting = false;
  #metronome: Metronome | null = null;

  async start() {
    if (this.running || this.#starting) return;
    // The click is played at the cues' level: muted, there's nothing to pick on.
    if (settings.volume === 0) {
      this.status = 'The click is muted. Turn up the volume under Sound cues, above.';
      return;
    }
    const ctx = ensureAudio();
    this.#starting = true;
    this.status = 'Waiting for the microphone…';
    const listening = await mic.forRun();
    if (!this.#starting || this.running) return; // stopped while waiting (Settings closed), or started again meanwhile
    this.#starting = false;
    if (!listening) {
      this.status = 'No microphone. Turn it on under Microphone, at the top.';
      return;
    }
    this.onStart();
    const t0 = ctx.currentTime + LEAD_IN;
    const clicks: Click[] = Array.from({ length: CALIBRATION_CLICKS }, (_, beat) => ({ time: t0 + beat * BEAT, accent: beat % 4 === 0 }));
    this.#metronome ??= new Metronome(ctx.sampleRate, play);
    this.#metronome.schedule(clicks, settings.volume);
    const reported = reportedLatency(ctx, mic.inputLatency);
    // A note a click: which note doesn't matter, only when it begins.
    const plan = planRun(Array.from({ length: CALIBRATION_CLICKS }, () => ({ string: 0, fret: 0 })), { bpm: CALIBRATION_BPM, perBeat: 1 });
    const timer = new NoteTimer(plan, ctx.sampleRate, { threshold: ONSET_THRESHOLD[settings.tone], gateDb: settings.gateDb, a4: settings.a4 });
    this.#run = { t0, reported, timer };
    this.downbeat = performance.now() + (t0 + reported - ctx.currentTime) * 1000;
    this.picks = 0;
    this.running = true;
    this.status = '';
  }

  /** Stops a calibration under way, or waiting for the microphone. The offset stays where the picks left it. */
  stop(message = '') {
    if (!this.#run && !this.#starting) return;
    this.#starting = false;
    this.#metronome?.stop();
    this.#run = null;
    this.running = false;
    this.downbeat = null;
    this.status = message;
  }

  /** A microphone frame (see MicListener), while a calibration runs. */
  frame(frame: Frame) {
    const run = this.#run;
    if (!run) return;
    const end = frame.time + frame.span / 2 - run.t0 - run.reported; // the newest sample, in seconds from the first click
    if (run.timer.hear(frame.samples, end, frame.voiced).length) {
      this.picks = pickOffsets(run.timer.heard, BEAT).length;
      const offset = offsetFromPicks(run.timer.heard, BEAT);
      if (offset !== null) updateSettings({ timingOffset: offset });
    }
    if (end > LENGTH) this.stop(offsetFromPicks(run.timer.heard, BEAT) === null ? 'Too few picks were heard to go by. Pick one note on every click.' : '');
  }
}

export const calibrator = new Calibrator();
