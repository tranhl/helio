import { readFile } from 'node:fs/promises';
import type { Download, Page } from '@playwright/test';
import { test, expect } from './fixtures.ts';
import { readWav } from '../src/common/audio/wav.ts';
import { replay } from '../src/common/audio/replay.ts';
import type { DiagnosticReport } from '../src/common/audio/diagnostics.types.ts';
import './echo.spec.types.ts';

const DELAY = 0.06; // seconds from the app playing a sound to the microphone hearing it
const ROOM = 0.001; // how loud the room is, of full scale: its hiss, under everything the microphone hears

/**
 * The microphone hears what the app plays, as it does through speakers: everything the app
 * sends to its output comes back into its microphone a little later, over the hiss of a quiet
 * room. So the canceller has the real thing to work on: the browser's own audio clock, frames
 * and latency.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(([delaySeconds, ROOM]) => {
    const contexts: AudioContext[] = [];
    window.AudioContext = class extends AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        contexts.push(this);
      }
    };
    let loop: DelayNode | null = null;
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => unknown;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      const result = connect.apply(this, args);
      if (loop && this.context === loop.context && args[0] === this.context.destination) connect.call(this, loop);
      return result;
    } as typeof AudioNode.prototype.connect;
    // The app makes its audio context before it asks for the microphone.
    navigator.mediaDevices.getUserMedia = async () => {
      const context = contexts[0];
      const delay = context.createDelay(1);
      delay.delayTime.value = delaySeconds;
      const microphone = context.createMediaStreamDestination();
      connect.call(delay, microphone);
      // A room is never silent, and the app counts the audio on by the audio itself: in exact silence it has only the clock.
      const hiss = context.createBuffer(1, 4 * context.sampleRate, context.sampleRate);
      let seed = 7;
      hiss.getChannelData(0).forEach((_, i, samples) => (samples[i] = ROOM * (((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31) - 1)));
      const room = context.createBufferSource();
      room.buffer = hiss;
      room.loop = true;
      connect.call(room, microphone);
      room.start();
      loop = delay;
      return microphone.stream;
    };
  }, [DELAY, ROOM]);
});

/** Plays twelve notes of a drill to the click, and checks each click heard back was matched against its echo. */
async function clicksAreMatched(page: Page) {
  await page.addInitScript(() => localStorage.setItem('helio:drills:v1', JSON.stringify({ pattern: '1234', fret: 1, notes: 'quarters', ladder: false, bpm: 120 })));
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsWhere')).toHaveText(/^Note 12 /, { timeout: 12_000 });
  // Stopping cuts a click that's sounding short, and what comes back of it isn't the click: so that note's click is let end.
  await page.waitForTimeout(200);
  await page.keyboard.press('Space');

  const { hearings, stats } = await page.evaluate(() => window.helioEchoes());
  console.log(
    `echo: ${stats.learned} hearings learned from, ${stats.settled} matched; explained ${hearings.map((h) => Math.round(h.explained * 100)).join(', ')} %; ` +
      `delay ${hearings.map((h) => (h.delay * 1000).toFixed(1)).join(', ')} ms; moved ${hearings.map((h) => h.off.toFixed(2)).join(', ')} samples`,
  );
  // Two clicks (the accent and the beat), each kept at its first hearing; every one after is matched against what was kept.
  expect(stats.missing, 'echoes taken as gone').toBe(0);
  expect(hearings.length, 'clicks matched against their echo').toBeGreaterThanOrEqual(8);
  for (const hearing of hearings) {
    expect(hearing.explained, 'the share of what came back that the echo explains').toBeGreaterThan(0.95);
    expect(hearing.delay, 'seconds from playing to hearing: the loop, and the browser carrying it').toBeGreaterThan(DELAY);
    expect(hearing.delay).toBeLessThan(DELAY + 0.15);
    expect(Math.abs(hearing.off), 'samples the delay moved between hearings').toBeLessThan(1);
  }
  expect(stats.learned, 'hearings learned from').toBeGreaterThanOrEqual(hearings.length);
}

test("echo: the app's click, heard back by the microphone, is found, learned over the count-in, and matched click after click", async ({ page }) => {
  await clicksAreMatched(page);
});

test('echo: in a browser that changes the audio a little each time it is read, the click is matched all the same', async ({ page }) => {
  // As a browser does to keep a page from telling machines apart by their audio: no two readings of the same audio agree, to parts in a million.
  await page.addInitScript(() => {
    const read = AnalyserNode.prototype.getFloatTimeDomainData;
    AnalyserNode.prototype.getFloatTimeDomainData = function (samples) {
      read.call(this, samples);
      for (let i = 0; i < samples.length; i++) samples[i] *= 1 + (Math.random() - 0.5) * 2e-5;
    };
  });
  await clicksAreMatched(page);
});

test('echo: helioDiagnose() downloads a report of a bar of Rhythm and a capture of what the microphone heard, which replays as it was heard', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('helio:settings:v1', JSON.stringify({ introDone: true, progression: 'pop', pattern: 'quarters', bpm: 120, repeats: 1 })),
  );
  await page.goto('/#rhythm');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#rhythmStart').click();
  const stage = page.locator('#rhythmStage');
  await expect(stage).toHaveAttribute('data-downbeat', /\d/);
  // The bar counted in, and the first bar.
  const downbeat = Number(await stage.getAttribute('data-downbeat'));
  await page.waitForFunction((at) => performance.now() > at + 2300, downbeat, { timeout: 10_000 });

  const downloads: Download[] = [];
  page.on('download', (download) => downloads.push(download));
  await page.evaluate(() => window.helioDiagnose().then(() => {}));
  await expect.poll(() => downloads.length).toBe(2);
  const [json, wav] = [...downloads].sort((a, b) => a.suggestedFilename().localeCompare(b.suggestedFilename())).reverse();
  expect(json.suggestedFilename()).toMatch(/^helio-diagnosis-\d{8}-\d{6}\.json$/);
  expect(wav.suggestedFilename(), 'the same time in both names').toBe(json.suggestedFilename().replace('diagnosis', 'capture').replace('.json', '.wav'));
  const report: DiagnosticReport = JSON.parse(await readFile(await json.path(), 'utf8'));
  const capture = readWav(await readFile(await wav.path()));

  const played = report.log.filter((entry) => entry.kind === 'played');
  const hearings = report.log.flatMap((entry) => (entry.kind === 'heard' ? [entry.hearing] : []));
  console.log(
    `diagnose: ${played.length} sounds played, ${hearings.length} heard whole; frames ${(report.cadence.meanInterval * 1000).toFixed(1)} ms apart on average, ` +
      `${(report.cadence.longestInterval * 1000).toFixed(1)} at most, ${report.cadence.slipped} slipped; mic settings ${JSON.stringify(report.microphone.track?.settings)}`,
  );
  expect(new Set(played.map((entry) => 'sound' in entry && entry.sound)), 'the clicks, by name').toEqual(new Set(['click (accent)', 'click']));
  expect(hearings.length, 'clicks heard whole: the count-in and the first bar, but for the first of each').toBeGreaterThanOrEqual(4);
  expect(report.canceller.sounds.map((sound) => sound.name).sort()).toEqual(['click', 'click (accent)']);
  expect(report.canceller.sounds.every((sound) => sound.learned)).toBe(true);
  expect(report.microphone.track?.settings, "the microphone's settings").toBeTruthy();
  expect(report.microphone.track?.frame.samples).toBeGreaterThanOrEqual(16384);
  expect(report.cadence.frames, 'frames cleaned').toBeGreaterThan(50);
  expect(report.cadence.meanInterval, 'seconds between frames').toBeGreaterThan(0.02);
  expect(report.cadence.meanInterval).toBeLessThan(0.1);
  expect(report.cadence.frameLength).toBe(report.microphone.track!.frame.seconds);
  expect(report.cadence.slipped, 'frames that weren’t counted on by the audio they share with the last').toBe(0);

  expect(capture.channels, 'the mic as heard, once cleaned, and the sounds as played').toHaveLength(3);
  expect(capture.sampleRate).toBe(report.capture.sampleRate);
  expect(capture.channels[0].length).toBe(report.capture.length);
  const loudest = (channel: Float32Array) => channel.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  expect(loudest(capture.channels[0]), 'the clicks, heard back').toBeGreaterThan(0.01);
  expect(loudest(capture.channels[2]), 'the clicks, as played').toBeGreaterThan(0.01);

  // Played back through a fresh canceller, the capture is heard as the app heard it.
  expect(report.capture.complete).toBe(true);
  expect(replay(report, capture.channels).hearings).toEqual(hearings);
});
