/**
 * Plays a capture from helioDiagnose() back through the echo canceller as the code has it now
 * (see src/common/audio/replay.ts), and prints what it made of each sound beside what the app did:
 *
 *   npm run replay -- helio-diagnosis-<time>.json helio-capture-<time>.wav
 */
import { readFileSync } from 'node:fs';
import { readWav } from '../src/common/audio/wav.ts';
import { replay } from '../src/common/audio/replay.ts';
import { tally } from '../src/common/audio/capture.ts';
import type { DiagnosticReport } from '../src/common/audio/diagnostics.types.ts';
import type { LogEntry } from '../src/common/audio/capture.types.ts';

const [reportFile, wavFile] = process.argv.slice(2);
if (!reportFile || !wavFile) {
  console.error('Usage: npm run replay -- helio-diagnosis-<time>.json helio-capture-<time>.wav');
  process.exit(2);
}
const report = JSON.parse(readFileSync(reportFile, 'utf8')) as DiagnosticReport;
const wav = readWav(readFileSync(wavFile));
const { capture } = report;
if (report.version !== 1 || !capture?.inputs) throw new Error(`${reportFile} isn't a report from helioDiagnose().`);
if (wav.sampleRate !== capture.sampleRate || wav.channels[0]?.length !== capture.length) {
  throw new Error(`${wavFile} isn't the capture ${reportFile} describes: ${wav.sampleRate} Hz and ${wav.channels[0]?.length} samples, not ${capture.sampleRate} Hz and ${capture.length}.`);
}

const replayed = replay(report, wav.channels);
const frames = capture.inputs.filter((input) => input.kind === 'frame').length;
const from = capture.start / capture.sampleRate;
console.info(
  `${(capture.length / capture.sampleRate).toFixed(1)} s of audio from ${from.toFixed(2)} s on the audio clock, ${frames} frames, ` +
    (capture.complete ? 'all since the canceller began.' : 'not all since the canceller began: the replay starts afresh there.'),
);

/** What happened to each sound from the capture's start on: in the app, and in the replay. */
const since = (log: LogEntry[]) => log.filter((entry) => entry.t >= from && !(entry.kind === 'played' && entry.at < from));
const rows = (log: LogEntry[], who: string) =>
  tally(since(log)).map(({ sound, played, searched, found, late, kept, heard, clear, unseen, forgotten, explained, delay }) => ({
    sound,
    who,
    played,
    searched,
    found,
    late,
    kept,
    heard,
    clear,
    unseen,
    forgotten,
    'explained (%)': explained === null ? '' : Math.round(explained * 100),
    'delay (ms)': delay === null ? '' : (delay * 1000).toFixed(1),
  }));
const app = rows(report.log, 'app');
const again = rows(replayed.log, 'replay');
console.table([...app, ...again].sort((a, b) => a.sound.localeCompare(b.sound)));

const heard = (log: LogEntry[]) => JSON.stringify(since(log).flatMap((entry) => (entry.kind === 'heard' ? [entry.hearing] : [])));
console.info(
  heard(report.log) === JSON.stringify(replayed.hearings)
    ? `The replay heard every sound as the app did: ${replayed.hearings.length} hearings.`
    : `The replay heard ${replayed.hearings.length} sounds whole; the app's log has ${since(report.log).filter((e) => e.kind === 'heard').length} over the same audio.`,
);
const { learned, settled, missing } = replayed.stats;
console.info(`Replay: ${learned} hearings learned from, ${settled} taken out as heard, ${missing} forgotten for not arriving.`);
