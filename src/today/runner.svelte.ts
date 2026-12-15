/**
 * A run of notes played with the click, timed note by note (see timing.ts): four clicks count
 * it in, then each note is heard, timed and its pitch checked as it's played. Today's
 * exercises run on it, and so does Drills.
 *
 * Times are as in the Rhythm view: the run is planned in seconds from the first beat (`t0`,
 * on the audio clock); the click leaves the speakers a little later, and the guitar played
 * with it reaches the analyser later still. How much later is the browser's figure and the
 * timing offset in Settings: the player's own, or measured from the click as the microphone
 * hears it (see RunLatency). What's drawn follows the click as it's heard (see eachFrame).
 */
import { arrivalOf, ensureAudio, play } from '../common/audio/audio.svelte.ts';
import { reportedLatency, RunLatency } from '../common/audio/latency.ts';
import { COUNT_IN, matchNotes, NoteTimer, PITCH_READY } from './timing.ts';
import { countdownAt } from '../common/countdown.ts';
import { eachFrame } from '../common/audio/sync.ts';
import { clickSound, Metronome } from '../rhythm/metronome.ts';
import { mic, NO_MIC } from '../common/audio/mic.svelte.ts';
import { ONSET_THRESHOLD } from '../common/audio/listener.ts';
import { settings, updateSettings } from '../settings/settings.svelte.ts';
import type { Click } from '../rhythm/metronome.types.ts';
import type { Countdown } from '../common/countdown.types.ts';
import type { Frame } from '../common/audio/listener.types.ts';
import type { FinishedRun, NoteResult, TimingPlan } from './timing.types.ts';

const LEAD_IN = 0.3; // seconds from Start to the first count-in click

interface Run {
  /** When it was started, ms since epoch. */
  started: number;
  plan: TimingPlan;
  t0: number;
  latency: RunLatency;
  timer: NoteTimer;
  /** Stops drawing the run. */
  stopDrawing: () => void;
}

export class NoteRunner {
  running = $state(false);
  status = $state('');
  /** The run under way, or the last one: each note and what was heard for it. */
  results = $state.raw<NoteResult[]>([]);
  /** The note due: from its click, as heard, to the next note's (the last till the run ends); -1 before the first. */
  now = $state(-1);
  /**
   * Where the run is, in notes, as the player hears the click: a note's place at its click, moving
   * on evenly to the next's (1.5 halfway from the second note's click to the third's); the first's
   * through the count-in, the last's once past it.
   */
  place = $state(0);
  /** The count-in under way: its clicks still to come, the one sounding now among them (see countdownAt), or null. */
  countdown = $state.raw<Countdown | null>(null);
  /** The bar along the foot of the card: draining through the count-in, then filling as the notes come due. */
  progress = $state(0);
  downbeat = $state<number | null>(null); // for end-to-end tests: when (performance.now()) the analyser should hear the first beat

  #run: Run | null = null;
  #starting = false;
  #metronome: Metronome | null = null;
  #onFinish: (run: FinishedRun) => void;

  /** `onFinish` is told of each run played to its end. */
  constructor(onFinish: (run: FinishedRun) => void) {
    this.#onFinish = onFinish;
  }

  /** Forgets the last run, between runs. */
  clear() {
    if (!this.running) this.results = [];
  }

  async start(plan: TimingPlan) {
    if (this.running || this.#starting) return;
    const ctx = ensureAudio();
    this.#starting = true;
    this.status = 'Waiting for the microphone…';
    const listening = await mic.forRun();
    this.#starting = false;
    if (!listening) {
      this.status = NO_MIC;
      return;
    }
    const t0 = ctx.currentTime + LEAD_IN + COUNT_IN * plan.beat;
    const clicks: Click[] = [];
    for (let beat = -COUNT_IN; beat * plan.beat <= plan.length; beat++) clicks.push({ time: t0 + beat * plan.beat, accent: beat % COUNT_IN === 0 });
    this.#metronome ??= new Metronome(ctx.sampleRate, play);
    this.#metronome.schedule(clicks, settings.volume);
    const sounds = [false, true].map((accent) => clickSound(accent, ctx.sampleRate));
    const latency = new RunLatency(reportedLatency(ctx, mic.inputLatency), { set: settings.timingOffset, measured: settings.timingMeasured }, () => arrivalOf(sounds));
    const timer = new NoteTimer(plan, ctx.sampleRate, { threshold: ONSET_THRESHOLD[settings.tone], gateDb: settings.gateDb, a4: settings.a4 });
    this.#run = { started: Date.now(), plan, t0, latency, timer, stopDrawing: eachFrame(this.#draw) };
    this.results = matchNotes(plan, []).results;
    this.downbeat = performance.now() + (t0 + latency.seconds - ctx.currentTime) * 1000;
    this.running = true;
    this.status = settings.volume > 0 ? '' : 'The click is muted. Turn it up in {gear} Settings, under Sound cues.';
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
    // Once the click is heard back, the run is timed by when it arrives: the notes heard till then were that much out.
    const moved = run.latency.read();
    if (moved) run.timer.rebase(moved);
    const end = frame.time + frame.span / 2 - run.t0 - run.latency.seconds; // the newest sample, in seconds from the first beat
    if (run.timer.hear(frame.samples, end, frame.voiced).length || moved) this.results = matchNotes(run.plan, run.timer.heard).results;
    if (end > run.plan.length + run.plan.slot / 2 + PITCH_READY) this.#finish(run);
  }

  /** Each frame: the note to play now, as the player hears the click. */
  #draw = (heard: number | null) => {
    const run = this.#run;
    if (!run || heard === null) return;
    const at = heard - run.t0;
    this.now = at < 0 ? -1 : Math.min(Math.floor(at / run.plan.slot), run.plan.notes.length - 1);
    this.place = Math.max(0, Math.min(at / run.plan.slot, run.plan.notes.length - 1));
    this.countdown = countdownAt(at, run.plan.beat, COUNT_IN);
    this.progress = at < 0 ? (this.countdown?.left ?? 1) : (this.now + 1) / run.plan.notes.length;
  };

  #finish(run: Run) {
    const { results, extras } = matchNotes(run.plan, run.timer.heard);
    this.#close();
    this.results = results;
    this.#onFinish({ started: run.started, plan: run.plan, results, extras });
  }

  #close() {
    // What the run measured is kept: the next run starts on it, and Settings shows it.
    const found = this.#run?.latency.found ?? null;
    if (found !== null) updateSettings({ timingMeasured: found });
    this.#metronome?.stop();
    this.#run?.stopDrawing();
    this.#run = null;
    this.running = false;
    this.now = -1;
    this.place = 0;
    this.countdown = null;
    this.progress = 0;
    this.downbeat = null;
  }
}
