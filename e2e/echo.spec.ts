import { test, expect } from './fixtures.ts';
import './echo.spec.types.ts';

const DELAY = 0.06; // seconds from the app playing a sound to the microphone hearing it

/**
 * The microphone hears what the app plays, as it does through speakers: everything the app
 * sends to its output comes back into its microphone a little later. So the canceller has the
 * real thing to work on: the browser's own audio clock, frames and latency.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript((delaySeconds) => {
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
      loop = delay;
      return microphone.stream;
    };
  }, DELAY);
});

test("echo: the app's click, heard back by the microphone, is found, learned over the count-in, and matched click after click", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('helio:drills:v1', JSON.stringify({ pattern: '1234', fret: 1, notes: 'quarters', ladder: false, bpm: 120 })));
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsWhere')).toHaveText(/^Note 12 /, { timeout: 12_000 });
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
});
