import { expect, test } from 'vitest';
import { EchoCanceller } from './echo.ts';
import { EchoCapture, tally } from './capture.ts';
import { replay } from './replay.ts';
import { readWav, writeWav } from './wav.ts';
import { clickSound } from '../../rhythm/metronome.ts';
import { heardBack, roomPath } from './testing/room.ts';
import { mulberry32, strum } from './testing/synth.ts';
import type { DiagnosticReport } from './diagnostics.types.ts';
import type { LogEntry } from './capture.types.ts';

const SR = 48000;
const SIZE = 16384;
const BEAT = 0.5;
const DELAY = 0.07;

/**
 * A run as the app has it, with diagnostics on: a bar counted in, then two bars with a note
 * played on every other beat, the click coming back through a room. Every click is played up
 * front, as the metronome does, and the frames come every 40 ms or so, the audio moving on in
 * blocks of 128, with a stretch of audio missed and the echoes forgotten after it, and one frame
 * counted a block late, as when the audio clock is read just after it moves on.
 */
function session(seconds = 30) {
  const accent = clickSound(true, SR);
  const beat = clickSound(false, SR);
  const played = Array.from({ length: 12 }, (_, i) => ({ sound: i % 4 === 0 ? accent : beat, at: Math.round((1 + i * BEAT) * SR) / SR + 0.25 / SR, level: 0.13 }));
  const length = 8 * SR;
  const mic = heardBack(played, length, { delay: DELAY, path: roomPath() });
  const hiss = mulberry32(3);
  for (let i = 0; i < length; i++) mic[i] += 3e-4 * (2 * hiss() - 1);
  for (let i = 4; i < 12; i += 2) {
    const note = strum([-1, -1, 3, -1, -1, -1], { sampleRate: SR, offset: 0, length: 0.4 * SR, seed: i, noiseDb: -200 });
    const from = Math.round((1 + i * BEAT + DELAY + 0.01) * SR);
    note.forEach((v, j) => (mic[from + j] += v));
  }

  const canceller = new EchoCanceller(SR);
  const capture = new EchoCapture(SR, { seconds, name: (dry) => (dry === accent ? 'click (accent)' : 'click') });
  canceller.watch = capture;
  canceller.latency = 0.045;
  const callOff = played.map(({ sound, at, level }) => canceller.played(sound, at, level));
  const rand = mulberry32(8);
  let [gapped, slipped, stopped] = [false, false, false];
  for (let end = SIZE; end <= length; end += 128 * (14 + Math.floor(rand() * 3))) {
    if (!gapped && end > 3 * SR) {
      gapped = true;
      end += SIZE + 9000; // some audio missed: the listener forgets the echoes
      canceller.reset();
      canceller.latency = 0.05;
    }
    const late = !slipped && end > 5.05 * SR ? 128 : 0;
    slipped ||= late > 0;
    canceller.clean(mic.slice(end - late - SIZE, end - late), end);
    if (!stopped && end > 6.2 * SR) {
      stopped = true;
      callOff.forEach((off) => off(end / SR)); // stopped: the clicks still to come called off
    }
  }
  return { canceller, capture };
}

const heard = (log: LogEntry[]) => log.flatMap((entry) => (entry.kind === 'heard' ? [entry.hearing] : []));

test('a capture written to its two files and replayed through a fresh canceller is heard as it was, hearing for hearing', () => {
  const { canceller, capture } = session();
  const { layout, channels } = capture.take();
  const report: Pick<DiagnosticReport, 'capture'> = JSON.parse(JSON.stringify({ capture: layout }));
  const wav = readWav(writeWav({ sampleRate: SR, channels }));

  const replayed = replay(report, wav.channels);
  const live = heard(capture.log);
  console.info(`replayed: ${replayed.hearings.length} hearings, ${replayed.stats.learned} learned from; ${layout.gaps.length} gap, ${layout.inputs.length} inputs`);
  expect(layout.complete).toBe(true);
  expect(layout.gaps).toHaveLength(1);
  expect(capture.log.filter((entry) => entry.kind === 'slipped'), 'the frame counted late, and those after it that overlap it').toHaveLength(1);
  expect(capture.cadence.slipped).toBeGreaterThan(1);
  expect(live.length, 'clicks heard whole, before and after the gap').toBeGreaterThanOrEqual(5);
  expect(replayed.hearings).toEqual(live);
  expect(replayed.stats).toEqual(canceller.stats);
  // Each search, each echo kept, each reset and each sound called off, in the same order.
  expect(replayed.log).toEqual(capture.log);
});

test('a capture of only the last of a run says so, and its replay starts afresh there and learns the clicks again', () => {
  const { capture } = session(4);
  const { layout, channels } = capture.take();
  expect(layout.complete).toBe(false);
  expect(layout.length, 'the last 4 s').toBe(4 * SR);
  const first = layout.inputs.find((input) => input.kind === 'frame')!;
  expect(first.end - first.length, 'the first frame kept is all in the audio kept').toBeGreaterThanOrEqual(layout.start);
  const replayed = replay({ capture: layout }, channels);
  // The clicks whose time had passed before the first frame kept are too late to look for; the rest are found afresh.
  const click = tally(replayed.log).find((t) => t.sound === 'click')!;
  expect(click.late, 'played before the capture').toBeGreaterThan(0);
  expect(click.kept, 'found again, and kept as its echo').toBe(1);
  expect(click.heard, 'heard whole after').toBeGreaterThanOrEqual(2);
});
