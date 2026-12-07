/**
 * The Note timing view (dev only; see env.ts): play the spider walk with the click, and see
 * how well the app times each note and hears its pitch, at the tempos the daily plan needs.
 *
 * Times are as in the Rhythm view: the run is planned in seconds from the first beat (`t0`,
 * on the audio clock); the click leaves the speakers `outputLatency` later, and the guitar
 * played with it reaches the analyser `inputLatency` after that.
 */
import { ensureAudio } from '../common/audio/audio.svelte.ts';
import { matchNotes, NoteTimer, PITCH_READY, planRun, recordRun } from './note-timing.ts';
import { Metronome } from '../rhythm/metronome.ts';
import { mic } from '../common/audio/mic.svelte.ts';
import { ONSET_THRESHOLD } from '../common/audio/listener.ts';
import { settings } from '../settings/settings.svelte.ts';
import type { Click } from '../rhythm/metronome.types.ts';
import type { Frame } from '../common/audio/listener.types.ts';
import type { NoteResult, PlanOptions, TimingPlan, TimingRecord } from './note-timing.types.ts';

const LEAD_IN = 0.3; // seconds from Start to the first count-in click
const BEATS = 4; // clicks counted in

interface Run {
  ctx: AudioContext;
  plan: TimingPlan;
  t0: number;
  outputLatency: number;
  latency: number;
  timer: NoteTimer;
}

class NoteTiming {
  bpm = $state(60);
  perBeat = $state(2);
  fret = $state(1);
  running = $state(false);
  status = $state('');
  /** The run under way, or the last one: each note and what was heard for it. */
  results = $state.raw<NoteResult[]>([]);
  /** The note to play now, by the clock, or -1. */
  now = $state(-1);
  /** Finished runs, newest first. */
  runs = $state.raw<TimingRecord[]>([]);
  downbeat = $state<number | null>(null); // for end-to-end tests: when (performance.now()) the analyser should hear the first beat

  #run: Run | null = null;
  #starting = false;
  #metronome: Metronome | null = null;

  /** The run Start will play. */
  get plan(): TimingPlan {
    return planRun({ bpm: this.bpm, perBeat: this.perBeat, fret: this.fret });
  }

  /** Changes the tempo, the notes to each click or the starting fret, between runs. */
  set(changes: Partial<PlanOptions>) {
    if (this.running) return;
    Object.assign(this, changes);
    this.results = [];
  }

  toggle() {
    if (this.running) this.stop('Stopped.');
    else this.start();
  }

  async start() {
    if (this.running || this.#starting) return;
    const ctx = ensureAudio();
    this.#starting = true;
    this.status = 'Waiting for the microphone…';
    const listening = await mic.forRun();
    this.#starting = false;
    if (!listening) {
      this.status = 'No microphone. Try again from Settings (⚙).';
      return;
    }
    const plan = this.plan;
    const t0 = ctx.currentTime + LEAD_IN + BEATS * plan.beat;
    const outputLatency = ctx.outputLatency || ctx.baseLatency || 0;
    const clicks: Click[] = [];
    for (let beat = -BEATS; beat * plan.beat <= plan.length; beat++) clicks.push({ time: t0 + beat * plan.beat, accent: beat % BEATS === 0 });
    this.#metronome ??= new Metronome(ctx);
    this.#metronome.schedule(clicks, settings.volume);
    const latency = outputLatency + mic.inputLatency;
    const timer = new NoteTimer(plan, ctx.sampleRate, { threshold: ONSET_THRESHOLD[settings.tone], gateDb: settings.gateDb, a4: settings.a4 });
    this.#run = { ctx, plan, t0, outputLatency, latency, timer };
    this.results = matchNotes(plan, []).results;
    this.downbeat = performance.now() + (t0 + latency - ctx.currentTime) * 1000;
    this.running = true;
    this.status = settings.volume > 0 ? '' : 'The click is muted (Settings › Sound cues).';
    this.tick();
  }

  /** Stops the run; a run stopped partway isn't kept. */
  stop(message = '') {
    if (!this.#run) return;
    this.#close();
    this.status = message;
  }

  /** A microphone frame (see MicListener). */
  frame(frame: Frame) {
    const run = this.#run;
    if (!run) return;
    const end = frame.time + frame.span / 2 - run.t0 - run.latency; // the newest sample, in seconds from the first beat
    if (run.timer.hear(frame.samples, end, frame.voiced).length) this.results = matchNotes(run.plan, run.timer.heard).results;
    if (end > run.plan.length + run.plan.slot / 2 + PITCH_READY) this.#finish(run);
  }

  /** Animation: the note to play now, as the player hears the click. */
  tick = () => {
    const run = this.#run;
    if (!run) return;
    requestAnimationFrame(this.tick);
    const at = run.ctx.currentTime - run.outputLatency - run.t0;
    const now = Math.round(at / run.plan.slot);
    this.now = at < -run.plan.slot / 2 || now >= run.plan.notes.length ? -1 : now;
  };

  #finish(run: Run) {
    const { results, extras } = matchNotes(run.plan, run.timer.heard);
    this.#close();
    this.results = results;
    this.runs = [recordRun(run.plan, results, extras), ...this.runs];
  }

  #close() {
    this.#metronome?.stop();
    this.#run = null;
    this.running = false;
    this.now = -1;
    this.downbeat = null;
  }
}

export const noteTiming = new NoteTiming();
