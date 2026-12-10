import { test, expect } from './fixtures.ts';
import type { Page } from '@playwright/test';
import type { SyncLog } from './sync.spec.types.ts';

/**
 * What's drawn keeps time with what's heard: each number of a count-in, and each note as it
 * comes due in Drills, reaches the screen on the refresh nearest its click, as the output says
 * it's heard. The page logs each sound scheduled and the frame each change was drawn in; a frame
 * reaches the screen one refresh after it starts. (Nothing is played into the fake mic here, so
 * every sound started is the app's.)
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const log: SyncLog = { context: null, sounds: [], counts: [], notes: [], frames: [] };
    window.syncLog = log;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, ...rest) {
      log.context = this.context as AudioContext;
      log.sounds.push(when);
      start.call(this, when, ...rest);
    };
    requestAnimationFrame(function frame(time) {
      log.frames.push(time);
      requestAnimationFrame(frame);
    });
    new MutationObserver(() => {
      const frame = Number(document.timeline.currentTime);
      const count = document.querySelector('.start .countdown-count')?.textContent;
      if (count && log.counts.at(-1)?.count !== count) log.counts.push({ count, frame });
      const note = Number(document.getElementById('drillsWhere')?.textContent?.match(/^Note (\d+)/)?.[1]);
      if (note && log.notes.at(-1)?.note !== note) log.notes.push({ note, frame });
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
});

/**
 * How far (ms) from when its click is heard each change reached the screen: each number of a
 * count-in of `clicks` clicks, and the first `notes` notes due after it, a click to each; and
 * the refresh (ms).
 */
function offsets(page: Page, clicks: number, notes: number) {
  return page.evaluate(
    ([clicks, notes]) => {
      const { context, sounds, counts, notes: due, frames } = window.syncLog;
      const stamp = context!.getOutputTimestamp();
      const heard = (t: number) => stamp.performanceTime! + (t - stamp.contextTime!) * 1000;
      const recent = frames.slice(-120);
      const gaps = recent
        .slice(1)
        .map((f, i) => f - recent[i])
        .sort((a, b) => a - b);
      const refresh = gaps[Math.floor(gaps.length / 2)];
      const times = [...sounds].sort((a, b) => a - b);
      const offset = (shown: { frame: number } | undefined, t: number) => (shown ? Math.round((shown.frame + refresh - heard(t)) * 10) / 10 : null);
      return {
        refresh,
        count: times.slice(0, clicks).map((t, i) => offset(counts.find((c) => c.count === String(clicks - i)), t)),
        note: times.slice(clicks, clicks + notes).map((t, i) => offset(due.find((d) => d.note === i + 1), t)),
      };
    },
    [clicks, notes],
  );
}

/** Each change, within a refresh of its click. */
async function expectInTime(page: Page, clicks: number, notes = 0) {
  const { refresh, ...shown } = await offsets(page, clicks, notes);
  for (const [what, off] of Object.entries(shown).filter(([, off]) => off.length)) {
    console.log(`sync: each ${what} ${off.join(', ')} ms from its click, refresh ${refresh.toFixed(1)} ms`);
    for (const offset of off) {
      expect(offset, `each ${what} shown: ${off.join(', ')} ms`).not.toBeNull();
      expect(Math.abs(offset!), `each ${what}, within a refresh of its click: ${off.join(', ')} ms`).toBeLessThanOrEqual(refresh);
    }
  }
}

test('sync: Chords shows its countdown on the refresh nearest each tick', async ({ page, app }) => {
  await app.open('challenge');
  await app.start();
  await expect(page.locator('#stage')).not.toHaveClass(/counting/, { timeout: 6_000 });
  await expectInTime(page, 3);
});

test('sync: Drills shows its count-in, and each note as it comes due, on the refresh nearest its click', async ({ page }) => {
  // In quarters, a click to each note.
  await page.addInitScript(() => localStorage.setItem('helio:drills:v1', JSON.stringify({ pattern: '1234', fret: 1, notes: 'quarters', ladder: false, bpm: 120 })));
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.keyboard.press('Space');
  // Note 7 or any after it: at two notes a second, a look can fall either side of one.
  await expect(page.locator('#drillsWhere')).toHaveText(/^Note (?:[7-9]|\d\d) /, { timeout: 8_000 });
  await page.keyboard.press('Space');
  await expectInTime(page, 4, 6);
});

test('sync: Rhythm shows its count-in on the refresh nearest each click', async ({ page }) => {
  await page.goto('/#rhythm');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.keyboard.press('Space');
  await expect(page.locator('#rhythmWhere')).toHaveText(/^Bar/, { timeout: 6_000 });
  await page.keyboard.press('Space');
  await expectInTime(page, 4);
});
