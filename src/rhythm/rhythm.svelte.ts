/**
 * The Rhythm view: pick a progression, a strumming pattern and a tempo, then play along
 * with the metronome. Every strum is timed against its slot in the pattern, and every
 * bar's chord is checked string by string.
 *
 * Times: the run is planned in seconds from the first downbeat (`t0`, on the audio clock,
 * when the click is scheduled). The click leaves the speakers a little later, and the
 * guitar played with it reaches the analyser later still; so a strum heard at analyser time
 * T was played at plan time T − t0 − latency. The latency is the browser's figure and the
 * timing offset in Settings: the player's own, or measured from the click as the microphone
 * hears it (see RunLatency). What's drawn follows the click as it's heard (see eachFrame).
 */
import { COARSE_ONSET, ONSET_THRESHOLD, OnsetDetector, STRONG_ONSET, locateOnset } from '../common/audio/listener.ts';
import { clickSound, Metronome } from './metronome.ts';
import { countdownAt } from '../common/countdown.ts';
import { eachFrame } from '../common/audio/sync.ts';
import {
  BarJudge,
  BEATS_PER_BAR,
  CUSTOM,
  MATCH_WINDOW,
  MAX_BARS,
  currentPattern,
  currentProgression,
  gradeStrum,
  matchStrums,
  maxBpm,
  nextStrum,
  planRun,
  regrid,
  timingSummary,
} from './rhythm.ts';
import { arrivalOf, ensureAudio, play } from '../common/audio/audio.svelte.ts';
import { reportedLatency, RunLatency } from '../common/audio/latency.ts';
import { mic, NO_MIC } from '../common/audio/mic.svelte.ts';
import { practice } from '../today/log/log.svelte.ts';
import { rhythmHistory } from './history/history.svelte.ts';
import { runRecord } from './history/history.ts';
import { judgeLevel, settings, templates, updateSettings } from '../settings/settings.svelte.ts';
import type { Frame } from '../common/audio/listener.types.ts';
import type { Settings } from '../settings/settings.types.ts';
import type { Click } from './metronome.types.ts';
import type { Countdown } from '../common/countdown.types.ts';
import type { BarVerdict, LaneSlot, Pattern, Position, Progression, Run, RunResult } from './rhythm.types.ts';

const LEAD_IN = 0.3; // seconds from Start to the first count-in click

class Rhythm {
  running = $state(false);
  status = $state('');
  /** How the last run went (see #results). */
  result = $state.raw<RunResult | null>(null);
  /** Where the player is while a run plays. */
  position = $state.raw<Position | null>(null);
  lastBar = $state.raw<BarVerdict | null>(null); // the verdict on the bar just played
  progress = $state(0); // the bar under the stage: draining through the count-in, then how far through the run, 0–1
  /** The count-in bar under way: its clicks still to come (see countdownAt), or null. */
  countdown = $state.raw<Countdown | null>(null);
  downbeat = $state<number | null>(null); // for end-to-end tests: when (performance.now()) the analyser should hear the first downbeat

  #run: Run | null = null;
  #starting = false;
  #metronome: Metronome | null = null;

  /** The progression and pattern Start will play (or the run plays). */
  get progression(): Progression {
    return currentProgression(settings);
  }

  get pattern(): Pattern {
    return currentPattern(settings);
  }

  /** The fastest the pattern can be played: sixteenths only half as fast as eighths. */
  get maxBpm(): number {
    return maxBpm(this.pattern);
  }

  /** Changes a setting between runs: 'progression', 'pattern', 'bpm' or 'repeats'. */
  set<K extends 'progression' | 'pattern' | 'bpm' | 'repeats'>(key: K, value: Settings[K]): void {
    if (this.running) return;
    const changes: Partial<Settings> = { [key]: value };
    // Picking Custom before making one starts it from what was showing.
    if (key === 'progression' && value === CUSTOM) changes.customProgression = settings.customProgression ?? [...this.progression.chords];
    if (key === 'pattern' && value === CUSTOM) changes.customPattern = settings.customPattern ?? [...this.pattern.slots];
    // A pattern in sixteenths slows the tempo to what it can be played at.
    const bpm = Math.min(changes.bpm ?? settings.bpm, maxBpm(currentPattern({ ...settings, ...changes })));
    if (bpm !== settings.bpm) changes.bpm = bpm;
    updateSettings(changes);
    this.result = null;
    this.progress = 0;
  }

  /** Changes the progression bar by bar; a preset changed becomes the player's own. */
  editProgression(change: (chords: string[]) => void): void {
    if (this.running) return;
    const chords = [...this.progression.chords];
    change(chords);
    if (chords.length === 0 || chords.length > MAX_BARS) return;
    settings.customProgression = chords;
    this.set('progression', CUSTOM);
  }

  /** Turns a slot of the pattern to the next of rest, down and up. */
  editStrum(index: number): void {
    if (this.running) return;
    const slots = [...this.pattern.slots];
    slots[index] = nextStrum(slots[index]);
    settings.customPattern = slots;
    this.set('pattern', CUSTOM);
  }

  /** Writes the pattern in eighths or sixteenths (8 or 16 slots a bar), its strums kept where they fall. */
  setGrid(size: number): void {
    if (this.running || this.pattern.slots.length === size) return;
    settings.customPattern = regrid(this.pattern.slots, size);
    this.set('pattern', CUSTOM);
  }

  toggle() {
    if (this.running) this.stop('Stopped.');
    else this.start();
  }

  async start() {
    if (this.running || this.#starting) return;
    if (!this.pattern.slots.some(Boolean)) {
      this.status = 'The pattern is all rests.';
      return;
    }
    const ctx = ensureAudio();
    this.#starting = true;
    this.status = 'Waiting for the microphone…';
    const listening = await mic.forRun();
    this.#starting = false;
    if (!listening) {
      this.status = NO_MIC;
      return;
    }
    const progression = this.progression;
    const pattern = this.pattern;
    const plan = planRun({ progression, pattern, bpm: settings.bpm, repeats: settings.repeats });
    const t0 = ctx.currentTime + LEAD_IN + plan.barLength; // one bar of count-in first
    const clicks: Click[] = [];
    for (let beat = -BEATS_PER_BAR; beat < plan.bars.length * BEATS_PER_BAR; beat++) {
      clicks.push({ time: t0 + beat * plan.beat, accent: beat % BEATS_PER_BAR === 0 });
    }
    this.#metronome ??= new Metronome(ctx.sampleRate, play);
    this.#metronome.schedule(clicks, settings.volume);
    const sounds = [false, true].map((accent) => clickSound(accent, ctx.sampleRate));

    this.#run = {
      started: Date.now(),
      ctx,
      plan,
      pattern,
      bpm: settings.bpm,
      progression,
      t0,
      latency: new RunLatency(reportedLatency(ctx, mic.inputLatency), { set: settings.timingOffset, measured: settings.timingMeasured }, () => arrivalOf(sounds)),
      onsets: new OnsetDetector(ctx.sampleRate, { maxHz: 3000, threshold: ONSET_THRESHOLD[settings.tone] }),
      judge: new BarJudge({ templates, getLevel: judgeLevel }),
      heard: [], // strum times, in plan time
      matched: matchStrums(plan.strums, []),
      verdicts: [],
      stopDrawing: eachFrame(this.#draw),
    };
    this.result = null;
    this.lastBar = null;
    this.downbeat = performance.now() + (t0 + this.#run.latency.seconds - ctx.currentTime) * 1000;
    this.running = true;
    this.status = settings.volume > 0 ? '' : 'The metronome is muted. Turn it up in {gear} Settings, under Sound cues.';
  }

  /** Stops the run; a run stopped partway still shows how its finished bars went, and is saved. */
  stop(message = '') {
    const run = this.#run;
    if (!run) return;
    this.#close();
    if (run.verdicts.length) this.#end(run, false);
    else this.progress = 0;
    this.status = message;
  }

  #finish() {
    const run = this.#run;
    if (!run) return;
    this.#close();
    this.#end(run, true);
    this.status = '';
    practice.record('rhythm', run.plan.length);
  }

  /** Shows how the run went, and saves it with the time played (the count-in left out). */
  #end(run: Run, complete: boolean) {
    this.result = this.#results(run, complete);
    const seconds = Math.min(run.plan.length, Math.max(0, run.ctx.currentTime - run.t0));
    rhythmHistory.record(runRecord(this.result, run.started, seconds));
  }

  #close() {
    // What the run measured is kept: the next run starts on it, and Settings shows it.
    const found = this.#run?.latency.found ?? null;
    if (found !== null) updateSettings({ timingMeasured: found });
    this.#metronome?.stop();
    this.#run?.stopDrawing();
    this.#run = null;
    this.running = false;
    this.position = null;
    this.countdown = null;
    this.downbeat = null;
  }

  /** A microphone frame (see MicListener). */
  frame(frame: Frame): void {
    const run = this.#run;
    if (!run) return;
    const end = frame.time + frame.span / 2; // the analyser clock, at the newest sample
    // Once the click is heard back, the run is timed by when it arrives: the strums heard till then were that much out.
    const moved = run.latency.read();
    if (moved) {
      run.heard = run.heard.map((at) => at - moved);
      run.matched = matchStrums(run.plan.strums, run.heard);
    }
    const shift = run.t0 + run.latency.seconds; // analyser time → plan time
    // Loud enough on the newest slice counts too: the frame's level lags a strum out of
    // silence by ~0.1 s, and by then its attack is too old to be spotted.
    const loud = frame.voiced || run.onsets.newestLevelDb(frame.samples) > settings.gateDb;
    if (run.onsets.detect(frame.samples, end, loud)) {
      const before =
        locateOnset(frame.samples, run.ctx.sampleRate, 0.1) ??
        (run.onsets.lastFlux >= STRONG_ONSET ? COARSE_ONSET : null);
      const at = before === null ? null : end - before - shift;
      if (at !== null && at > -MATCH_WINDOW && at < run.plan.length + MATCH_WINDOW) {
        run.heard.push(at);
        run.matched = matchStrums(run.plan.strums, run.heard);
      }
    }

    // Each bar's chord, from the frames recorded entirely within it.
    const from = frame.time - frame.span / 2 - shift;
    const to = end - shift;
    const bar = run.plan.bars.find((b) => from >= b.start && to <= b.end);
    if (bar) run.judge.addFrame(bar, frame);
    const { bars } = run.plan;
    while (run.verdicts.length < bars.length && from >= bars[run.verdicts.length].end) {
      run.verdicts.push(run.judge.verdict(bars[run.verdicts.length]));
      this.lastBar = run.verdicts[run.verdicts.length - 1];
    }
    if (from > run.plan.length + MATCH_WINDOW) this.#finish();
  }

  /** The chord a frame was recorded during, if it lies within one bar of the run. */
  chordAt(frame: Frame): string | null {
    const run = this.#run;
    if (!run) return null;
    const shift = run.t0 + run.latency.seconds;
    const from = frame.time - frame.span / 2 - shift;
    const to = frame.time + frame.span / 2 - shift;
    return run.plan.bars.find((b) => from >= b.start && to <= b.end)?.chordId ?? null;
  }

  /** Each frame: where the player is in the pattern, as they hear it. */
  #draw = (heard: number | null) => {
    const run = this.#run;
    if (!run || heard === null) return;
    const { plan } = run;
    const pos = heard - run.t0;
    const barIndex = Math.min(plan.bars.length - 1, Math.floor(pos / plan.barLength));
    const shownBar = Math.max(0, barIndex);
    const counting = pos < 0;
    const beat = Math.floor((pos - Math.floor(pos / plan.barLength) * plan.barLength) / plan.beat) + 1;
    // The lane: this bar's slots, the one being played, and how each strum so far went.
    const slotNow = counting ? -1 : Math.floor((pos - shownBar * plan.barLength) / plan.slot);
    const strums = run.matched.strums.filter((s) => s.bar === shownBar);
    const slots = run.pattern.slots.map((_, i): LaneSlot => {
      const strum = strums.find((s) => s.slot === i);
      let grade: LaneSlot['grade'] = '';
      if (strum && !counting) {
        if (strum.offset !== null) grade = gradeStrum(strum.offset);
        else if (pos > strum.at + MATCH_WINDOW) grade = 'missed';
      }
      return { strum: Boolean(strum), now: i === slotNow, grade };
    });
    this.countdown = countdownAt(pos, plan.beat, Math.round(plan.barLength / plan.beat));
    this.progress = pos < 0 ? (this.countdown?.left ?? 1) : Math.min(1, pos / plan.length);
    this.position = {
      counting,
      beat: Math.min(BEATS_PER_BAR, beat),
      bar: barIndex,
      bars: plan.bars,
      shownBar,
      over: pos >= plan.length,
      slots,
    };
  };

  #results(run: Run, complete: boolean): RunResult {
    const bars = run.plan.bars.slice(0, run.verdicts.length);
    const planned = run.plan.strums.filter((s) => s.bar < bars.length);
    const matched = matchStrums(planned, run.heard.filter((t) => t < (bars.at(-1)?.end ?? 0) + MATCH_WINDOW));
    return {
      complete,
      progression: run.progression,
      pattern: run.pattern,
      bpm: run.bpm,
      summary: timingSummary(matched.strums.map((s) => s.offset), matched.extras.length),
      verdicts: run.verdicts,
      strums: run.verdicts.map((_, i) => matched.strums.filter((s) => s.bar === i)),
    };
  }
}

export const rhythm = new Rhythm();
