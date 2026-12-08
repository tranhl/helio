/**
 * On in dev only (see env.ts), to find what makes the sound cues break up and the audio die, and
 * why the app's own sounds are or aren't taken out of what the microphone hears. Logs to the
 * console when the audio context changes state, errors, stalls, or misses the speakers' deadline
 * (an underrun; only Chrome counts those), and keeps what the echo canceller is given and does
 * (see capture.ts). In the console:
 *
 * - `helioDiagnose()` downloads a report and a WAV of the last 30 s the canceller was given, and
 *   prints a summary. `npm run replay` plays the two back through the canceller (see replay.ts).
 * - `helioEchoes()` lists how the app's own sounds were heard back by the microphone (see echo.ts).
 * - `helioUnderruns()` lists the underruns. `helioRecording()` downloads what the page handed the
 *   speakers: if it's clean where the speakers broke up, the fault is after the page.
 *
 * Nothing is sent anywhere. All of it is kept in memory, in fixed amounts, until it's downloaded.
 */
import { EchoCapture, tally } from './capture.ts';
import { TUNING } from './echo.ts';
import { cueSound } from './cues.ts';
import { writeWav } from './wav.ts';
import { clickSound } from '../../rhythm/metronome.ts';
import { ENV } from '../env.ts';
import type { EchoCanceller } from './echo.ts';
import type { MicListener } from './listener.ts';
import type { CueKind } from './cues.types.ts';
import type { SoundTally } from './capture.types.ts';
import type { ContextExtras, ContextReport, DiagnosticReport, Helpers, LastCue, MicReport, PlaybackStats, TrackReport, Underrun } from './diagnostics.types.ts';

const LOOK_MS = 500;
const CLOCK_MS = 2000;

let capture: EchoCapture | null = null;
let listener: MicListener | null = null;
/** The microphone as it was when it last started or stopped: it's often off again by the time helioDiagnose() is called. */
let lastTrack: TrackReport | null = null;

export function watchAudio(ctx: AudioContext, canceller: EchoCanceller, lastCue: () => LastCue | null): void {
  const log = (message: string) => console.info(`[audio] ${new Date().toLocaleTimeString()} ${message}`);
  const warn = (message: string) => console.warn(`[audio] ${new Date().toLocaleTimeString()} ${message}`);
  const kept = new EchoCapture(ctx.sampleRate, { name: soundNames(ctx.sampleRate), clock: () => ctx.currentTime });
  capture = kept;
  canceller.watch = kept;

  ctx.addEventListener('statechange', () => {
    log(`Context ${ctx.state} at ${ctx.currentTime.toFixed(2)} s.`);
    kept.note({ kind: 'context', state: ctx.state });
  });
  ctx.addEventListener('error', (event) => warn(`Context error: ${(event as ErrorEvent).message ?? event.type}.`));
  navigator.mediaDevices?.addEventListener?.('devicechange', () => {
    log('Audio devices changed.');
    kept.note({ kind: 'devices' });
  });

  // The audio clock should keep pace with the wall clock while the context runs.
  let clock = { audio: ctx.currentTime, wall: performance.now(), running: false };
  setInterval(() => {
    const now = { audio: ctx.currentTime, wall: performance.now(), running: ctx.state === 'running' };
    const pace = (now.audio - clock.audio) / ((now.wall - clock.wall) / 1000);
    if (clock.running && now.running && !document.hidden && pace < 0.9) {
      warn(`The audio clock is stalling: ${Math.round(pace * 100)}% of real time.`);
    }
    clock = now;
  }, CLOCK_MS);

  try {
    record(ctx, log);
  } catch (err) {
    warn(`Can't record what the page plays: ${err}.`);
  }
  watchUnderruns(ctx, lastCue, log, warn, kept);

  (window as Window & Helpers).helioEchoes = () => {
    const hearings = kept.log.flatMap((entry) => (entry.kind === 'heard' ? [entry.hearing] : []));
    console.table(
      hearings.map((h) => ({
        'played at (s)': h.at.toFixed(2),
        'sound (ms)': Math.round(h.length * 1000),
        'explained (%)': Math.round(h.explained * 100),
        'on its own': h.clear,
        'moved (samples)': h.off.toFixed(2),
        loudness: h.loud.toFixed(2),
        'delay (ms)': (h.delay * 1000).toFixed(2),
        'drift (ppm)': h.driftPpm.toFixed(1),
        'in its way': h.noise.toFixed(2),
        there: h.there.toFixed(2),
      })),
    );
    const { learned, settled, missing } = canceller.stats;
    console.info(`[audio] Echoes: ${learned} hearings learned from, ${settled} taken out as heard, ${missing} forgotten for not arriving.`);
    return { hearings, stats: { learned, settled, missing } };
  };
  (window as Window & Helpers).helioDiagnose = () => diagnose(ctx, canceller, kept);
}

/** Notes the microphone starting and stopping, and describes it for helioDiagnose(). */
export function watchMic(mic: MicListener): void {
  listener = mic;
  mic.watch = (listening) => {
    const track = mic.stream?.getAudioTracks()[0] ?? null;
    if (track) lastTrack = trackReport(mic, track);
    capture?.note({ kind: 'mic', listening, label: track?.label ?? null });
  };
}

/** The app's sounds by name: the metronome's clicks and the cues, each made once, so known by its samples. */
function soundNames(sampleRate: number): (dry: Float32Array) => string | null {
  const cues: CueKind[] = ['tick', 'success', 'miss'];
  const names = new Map<Float32Array, string>([
    [clickSound(true, sampleRate), 'click (accent)'],
    [clickSound(false, sampleRate), 'click'],
    ...cues.map((kind): [Float32Array, string] => [cueSound(kind, sampleRate), `cue (${kind})`]),
  ]);
  return (dry) => names.get(dry) ?? null;
}

/** Downloads the report and the capture, with the same time in their names, and prints a summary. */
async function diagnose(ctx: AudioContext, canceller: EchoCanceller, kept: EchoCapture): Promise<DiagnosticReport> {
  // The devices first: everything after is taken at once.
  const devices = (await navigator.mediaDevices?.enumerateDevices?.()) ?? [];
  const time = new Date();
  const state = canceller.state();
  const { layout, channels } = kept.take();
  const track = listener?.stream?.getAudioTracks()[0] ?? null;
  const microphone: MicReport = {
    listening: track !== null,
    track: listener && track ? trackReport(listener, track) : lastTrack,
    devices: devices.map(({ kind, label }) => ({ kind, label })),
  };
  const report: DiagnosticReport = {
    version: 1,
    where: { userAgent: navigator.userAgent, platform: navigator.platform, env: ENV, time: time.toISOString() },
    context: contextReport(ctx),
    microphone,
    canceller: {
      tuning: TUNING,
      latency: { told: state.latency, outputLatency: ctx.outputLatency, baseLatency: ctx.baseLatency, inputLatency: listener?.inputLatency ?? null },
      driftPpm: state.driftPpm,
      stats: state.stats,
      sounds: state.sounds.map(({ dry, ...known }) => ({ name: kept.nameOf(dry), seconds: dry.length / ctx.sampleRate, ...known })),
    },
    log: kept.log,
    cadence: kept.cadence,
    capture: layout,
  };
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${time.getFullYear()}${pad(time.getMonth() + 1)}${pad(time.getDate())}-${pad(time.getHours())}${pad(time.getMinutes())}${pad(time.getSeconds())}`;
  const files = [`helio-diagnosis-${stamp}.json`, `helio-capture-${stamp}.wav`];
  download(files[0], new Blob([JSON.stringify(report, null, 1)], { type: 'application/json' }));
  download(files[1], new Blob([writeWav({ sampleRate: layout.sampleRate, channels })], { type: 'audio/wav' }));
  console.info(summary(report, files));
  return report;
}

function contextReport(ctx: AudioContext): ContextReport {
  const { sinkId, playbackStats: stats } = ctx as AudioContext & ContextExtras;
  const playbackStats: PlaybackStats | null = stats
    ? {
        underrunEvents: stats.underrunEvents,
        underrunDuration: stats.underrunDuration,
        totalDuration: stats.totalDuration,
        averageLatency: stats.averageLatency,
        maximumLatency: stats.maximumLatency,
      }
    : null;
  return {
    sampleRate: ctx.sampleRate,
    baseLatency: ctx.baseLatency,
    outputLatency: ctx.outputLatency,
    state: ctx.state,
    currentTime: ctx.currentTime,
    sinkId: sinkId === undefined ? null : typeof sinkId === 'string' ? sinkId : sinkId.type,
    outputTimestamp: ctx.getOutputTimestamp?.() ?? null,
    playbackStats,
  };
}

function trackReport(mic: MicListener, track: MediaStreamTrack): TrackReport {
  const settings = track.getSettings();
  const reported = typeof settings.latency === 'number' ? settings.latency : null;
  return {
    label: track.label,
    readyState: track.readyState,
    muted: track.muted,
    settings,
    constraints: track.getConstraints(),
    capabilities: track.getCapabilities?.() ?? null,
    inputLatency: { seconds: mic.inputLatency, from: reported === mic.inputLatency ? 'track' : 'default', reported },
    frame: { samples: mic.analyser?.fftSize ?? 0, seconds: mic.frameSpan },
  };
}

/** What helioDiagnose() prints. */
function summary(report: DiagnosticReport, files: string[]): string {
  const ms = (seconds: number | null | undefined) => (typeof seconds === 'number' ? `${(seconds * 1000).toFixed(1)} ms` : 'none');
  const { context, microphone, canceller, cadence, capture: layout } = report;
  const track = microphone.track;
  const switched = (on: boolean | string | undefined) => (on === undefined ? 'not reported' : typeof on === 'string' ? on : on ? 'on' : 'off');
  const reported = track?.inputLatency.reported ?? null;
  const latency = track?.inputLatency.from === 'track' ? 'as the track reports it' : `the default: the track reports ${reported === null ? 'none' : ms(reported)}`;
  const { learned, settled, missing } = canceller.stats;
  return [
    `Downloaded ${files.join(' and ')}: ${(layout.length / layout.sampleRate).toFixed(1)} s of audio, ${layout.complete ? 'all since the canceller began' : 'not all since the canceller began, so a replay starts afresh where the capture does'}.`,
    `Audio: ${context.sampleRate} Hz, ${context.state}, output latency ${ms(context.outputLatency)}, base latency ${ms(context.baseLatency)}. The canceller is told to expect each sound ${ms(canceller.latency.told)} after it's played.`,
    track
      ? `Microphone${microphone.listening ? '' : ' (off now; as it last was)'}: ${track.label || 'no label'}, ${track.settings.sampleRate ?? '?'} Hz; echo cancellation ${switched(track.settings.echoCancellation)}, noise suppression ${switched(track.settings.noiseSuppression)}, auto gain ${switched(track.settings.autoGainControl)}; input latency ${ms(track.inputLatency.seconds)}, ${latency}.`
      : 'Microphone: never on.',
    `Frames: ${cadence.frames} cleaned, ${ms(cadence.meanInterval)} apart on average and ${ms(cadence.longestInterval)} at most, ${ms(cadence.frameLength)} long; ${cadence.gaps} left a gap in the audio, and ${cadence.slipped} didn't match the audio before them.` +
      (cadence.changed ? ` ${cadence.changed} matched it but for what the browser changed in the reading: ${cadence.changedBy.toExponential(1)} of its energy at most.` : ''),
    ...tally(report.log).map(soundLine),
    `Echoes: ${learned} hearings learned from, ${settled} taken out as heard, ${missing} forgotten for not arriving.`,
  ]
    .map((line) => `[audio] ${line}`)
    .join('\n');

  function soundLine(t: SoundTally): string {
    const share = (x: number | null) => (x === null ? 'none' : `${Math.round(x * 100)}%`);
    const times = (n: number) => (n === 1 ? 'once' : `${n} times`);
    const missed = t.bestMissed === null ? '' : ` (the best miss explained ${share(t.bestMissed)}, of ${share(t.needed)} needed)`;
    const late = t.late ? `, ${t.late} too late to look` : '';
    const unseen = t.unseen ? `; ${t.unseen} never seen whole` : '';
    const forgotten = t.forgotten ? `; forgotten ${times(t.forgotten)}` : '';
    return (
      `${t.sound}: played ${t.played}; looked for ${times(t.searched)}, found ${t.found}${late}${missed}; ` +
      `heard ${t.heard} (${t.clear} on its own), ${share(t.explained)} explained on average${unseen}${forgotten}; delay ${ms(t.delay)}.`
    );
  }
}

function download(name: string, blob: Blob): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Records everything connected to the speakers, from now until the page is reloaded. */
function record(ctx: AudioContext, log: (message: string) => void): void {
  const tap = ctx.createMediaStreamDestination();
  const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => unknown;
  AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
    const result = connect.apply(this, args);
    if (args[0] === ctx.destination) connect.call(this, tap);
    return result;
  } as typeof AudioNode.prototype.connect;

  // Silence keeps flowing to the recorder between sounds, so the recording keeps real time.
  const silence = ctx.createConstantSource();
  silence.offset.value = 0;
  connect.call(silence, tap);
  silence.start();

  const chunks: Blob[] = [];
  // Opus in WebM where the browser has it (Chrome, Firefox); Safari records its own way.
  const opus = 'audio/webm;codecs=opus';
  const recorder = new MediaRecorder(tap.stream, {
    ...(MediaRecorder.isTypeSupported(opus) && { mimeType: opus }),
    audioBitsPerSecond: 256000,
  });
  recorder.addEventListener('dataavailable', (event) => chunks.push(event.data));
  recorder.start(1000);
  const started = new Date();
  log('Recording what the page plays. helioRecording() downloads it.');

  (window as Window & Helpers).helioRecording = () => {
    recorder.requestData();
    setTimeout(() => {
      const type = recorder.mimeType;
      const name = `helio-output-${started.toTimeString().slice(0, 8).replaceAll(':', '')}.${type.includes('mp4') ? 'm4a' : 'webm'}`;
      download(name, new Blob(chunks, { type }));
      log(`Downloaded ${name}, from ${started.toLocaleTimeString()}.`);
    }, 300);
  };
}

function watchUnderruns(
  ctx: AudioContext,
  lastCue: () => LastCue | null,
  log: (message: string) => void,
  warn: (message: string) => void,
  kept: EchoCapture,
): void {
  const stats = () => (ctx as AudioContext & ContextExtras).playbackStats;
  if (!stats()) {
    log("This browser doesn't count underruns. Chrome does.");
    return;
  }
  const underruns: Underrun[] = [];
  let seen = { events: stats()!.underrunEvents, seconds: stats()!.underrunDuration };
  let announced = false;
  setInterval(() => {
    const now = stats()!;
    // The latencies are only known once the audio runs.
    if (!announced && ctx.state === 'running') {
      announced = true;
      log(
        `Logging underruns. Buffer ${Math.round(ctx.baseLatency * ctx.sampleRate)} frames ` +
          `(${(ctx.baseLatency * 1000).toFixed(1)} ms), output latency ${Math.round(ctx.outputLatency * 1000)} ms, ` +
          `${ctx.sampleRate} Hz. helioUnderruns() lists them.`,
      );
    }
    const count = now.underrunEvents - seen.events;
    if (count <= 0) return;
    const gapMs = (now.underrunDuration - seen.seconds) * 1000;
    seen = { events: now.underrunEvents, seconds: now.underrunDuration };
    const cue = lastCue();
    const since = cue ? ctx.currentTime - cue.at : Infinity;
    const underrun: Underrun = {
      at: new Date().toLocaleTimeString(),
      count,
      gapMs: Math.round(gapMs * 10) / 10,
      lastCue: since < 5 ? `${cue!.kind}, ${Math.round(since * 1000)} ms before` : 'none in the last 5 s',
      hidden: document.hidden,
    };
    underruns.push(underrun);
    kept.note({ kind: 'underrun', count, gapMs: underrun.gapMs });
    warn(
      `Underrun x${count}, ${underrun.gapMs} ms of silence. Last cue: ${underrun.lastCue}. ` +
        `${now.underrunEvents} in ${(now.totalDuration / 60).toFixed(1)} min of audio.`,
    );
  }, LOOK_MS);

  (window as Window & Helpers).helioUnderruns = () => {
    const now = stats()!;
    console.table(underruns);
    log(
      `${now.underrunEvents} underruns, ${Math.round(now.underrunDuration * 1000)} ms of silence, in ` +
        `${(now.totalDuration / 60).toFixed(1)} min. Latency ${Math.round(now.averageLatency * 1000)} ms average, ` +
        `${Math.round(now.maximumLatency * 1000)} ms at most.`,
    );
  };
}
