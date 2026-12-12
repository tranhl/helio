import { readFile } from 'node:fs/promises';
import type { Download, Page } from '@playwright/test';
import { test, expect } from './fixtures.ts';
import { DELAY, loopBack } from './loopback.ts';
import { readWav } from '../src/common/audio/wav.ts';
import { replay } from '../src/common/audio/replay.ts';
import type { DiagnosticReport } from '../src/common/audio/diagnostics.types.ts';
import './echo.spec.types.ts';

// The microphone hears what the app plays, as it does through speakers (see loopback.ts).
test.beforeEach(({ page }) => loopBack(page));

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
