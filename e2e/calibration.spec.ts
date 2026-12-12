import type { Page } from '@playwright/test';
import { test, expect } from './fixtures.ts';
import { loopBack } from './loopback.ts';
import { CALIBRATION_BPM } from '../src/settings/timing/calibration.ts';
import './calibration.spec.types.ts';

const BEAT = 60 / CALIBRATION_BPM;
const LATE = 0.04; // seconds behind the click, as the browser's figure times it, that each note is played
const PICKS = 14;

/** Readies the picks, one note each, to play on the clicks. */
const readyPicks = (page: Page) =>
  page.evaluate(async (count) => {
    window.picks = [];
    for (let i = 0; i < count; i++) window.picks.push(await window.fakeMic.prepare([-1, -1, -1, 2, -1, -1], { until: 0.5, strumMs: 0, pick: 0.4, length: 24000, seed: 40 + i }));
  }, PICKS);

/** The timing offsets saved, seconds: the player's, and the one last measured. */
const saved = (page: Page) =>
  page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem('helio:settings:v1') ?? '{}');
    return { own: (settings.timingOffset ?? null) as number | null, measured: (settings.timingMeasured ?? null) as number | null };
  });

/** The offset the section shows, ms. */
const shown = async (page: Page) => Number(await page.locator('#timingValue').inputValue());

/** How far along the bar the line is, 0 to 1. */
const lineAt = (page: Page) => page.locator('#timingLine').evaluate((line) => Number(line.style.getPropertyValue('--at')));

async function openSettings(page: Page) {
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsDialog')).toBeVisible();
}

/**
 * Starts a calibration and plays `count` of the picks readied, one on each click from the first,
 * each `late` seconds behind its click as the browser's figure times it (by data-downbeat). Once
 * all are heard, presses Stop.
 */
async function pickAlong(page: Page, late: number, count = PICKS) {
  const calibrate = page.locator('#timingCalibrate');
  await calibrate.click();
  await expect(page.locator('#timingSection')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(
    ([late, beat, count]) => {
      const downbeat = Number(document.getElementById('timingSection')?.dataset.downbeat);
      const now = performance.now();
      window.picks.slice(0, count).forEach((id, click) => window.fakeMic.play(id, (downbeat - now) / 1000 + click * beat + late));
    },
    [late, BEAT, count],
  );
  await expect(calibrate).toHaveText('Stop');
  await expect(calibrate).toHaveAccessibleName('Stop calibrating');
  await expect(page.locator('#timingValue'), 'not set by hand meanwhile').toBeDisabled();
  await expect(page.locator('#timingSaid')).toHaveText(`Pick one note on every click. ${count} heard.`, { timeout: 20_000 });
  await calibrate.click();
  await expect(calibrate).toHaveText('Calibrate');
  await expect(calibrate).toHaveAccessibleName('Calibrate timing');
}

test('timing: Calibrate plays the click, and the line follows where the picks land: 40 ms further for picks 40 ms later', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await readyPicks(page);
  await openSettings(page);
  const said = page.locator('#timingSaid');
  await expect(said).toHaveText('Not measured yet.');
  await expect(page.locator('#timingReset'), 'nothing to reset').toHaveCount(0);
  expect(await shown(page)).toBe(0);
  expect(await lineAt(page), 'the line, at the browser’s estimate: a fifth of the way along').toBeCloseTo(0.2, 6);

  // Three picks are too few to go by: the line stays where it was.
  await pickAlong(page, LATE, 3);
  expect(await shown(page)).toBe(0);
  expect((await saved(page)).own).toBeNull();
  await expect(said).toHaveText('Not measured yet.');

  // One calibration: a pick on each of fourteen clicks, then on fourteen more, each 40 ms behind its click.
  const calibrate = page.locator('#timingCalibrate');
  await calibrate.click();
  await expect(page.locator('#timingSection')).toHaveAttribute('data-downbeat', /\d/);
  await page.evaluate(
    ([late, beat]) => {
      const first = (Number(document.getElementById('timingSection')?.dataset.downbeat) - performance.now()) / 1000;
      window.picks.forEach((id, click) => {
        window.fakeMic.play(id, first + click * beat);
        window.fakeMic.play(id, first + (window.picks.length + click) * beat + late);
      });
    },
    [LATE, BEAT],
  );
  // Picks on the click land where the fake microphone itself puts them: what the browser's figure leaves out.
  await expect(said).toHaveText(`Pick one note on every click. ${PICKS} heard.`, { timeout: 20_000 });
  const onClick = await shown(page);
  expect(await lineAt(page), 'the line is at the offset shown').toBeCloseTo((onClick + 100) / 500, 6);
  expect((await saved(page)).own, 'kept as it moves').toBeCloseTo(onClick / 1000, 9);
  // Twelve picks on, the line has followed the player 40 ms along.
  await expect(said).toHaveText(`Pick one note on every click. ${2 * PICKS} heard.`, { timeout: 20_000 });
  const late = await shown(page);
  await calibrate.click();
  await expect(calibrate).toHaveText('Calibrate');
  const { own } = await saved(page);
  console.log(`timing: picks on the click put the offset at ${onClick} ms, then picks ${LATE * 1000} ms behind it at ${late} ms; saved ${own}`);
  // Side by side with the other tests, the browser's audio now and then slips a block, 10 ms, mid-run (the unit tests hold the sums to 5 ms).
  expect(Math.abs(late - onClick - LATE * 1000), 'ms out').toBeLessThanOrEqual(12);
  expect(own, 'saved as shown').toBeCloseTo(late / 1000, 9);
  expect(await lineAt(page)).toBeCloseTo((late + 100) / 500, 6);
  await expect(said).toHaveText('Set by you.');
  await expect(page.locator('#timingReset')).toBeVisible();
});

test('timing: a Drills run under Settings stops as a calibration starts; after it, a run played as far behind the click as the picks were reads on time', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('helio:drills:v1', JSON.stringify({ pattern: '1234', fret: 5, notes: 'eighths', ladder: false, bpm: 120 })));
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await readyPicks(page);

  // A run under way stops as the calibration starts: its click and the calibration's never sound together.
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  await openSettings(page);
  await pickAlong(page, LATE);
  await expect(page.locator('#drillsStart')).toContainText('Start');
  await expect(page.locator('#drillsSay')).toContainText('Stopped to calibrate the timing.');
  const { own } = await saved(page);
  expect(own).not.toBeNull();
  await page.locator('#settingsClose').click();
  await expect(page.locator('#settingsDialog')).toBeHidden();

  await page.evaluate(async () => {
    const { planRun } = await import('/src/today/timing.ts');
    const { simplePattern, spiderWalk } = await import('/src/today/exercises.ts');
    const plan = planRun(spiderWalk(5, simplePattern('1234')), { bpm: 120, perBeat: 2 });
    const ids: number[] = [];
    for (const [i, note] of plan.notes.entries()) {
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[note.string] = note.fret;
      ids.push(await window.fakeMic.prepare(frets, { until: plan.slot, strumMs: 0, pick: 0.4, length: 24000, seed: 120 + i }));
    }
    window.walk = { plan, ids };
  });
  await page.keyboard.press('Space');
  await expect(page.locator('#drillsNeck')).toHaveAttribute('data-downbeat', /\d/);
  // The run's downbeat has the offset in it. Less the offset it is the click as the browser's figure times it, which the picks were LATE behind.
  await page.evaluate(
    ([own, late]) => {
      const { plan, ids } = window.walk;
      const downbeat = Number(document.getElementById('drillsNeck')?.dataset.downbeat);
      const at = (downbeat - performance.now()) / 1000 - own + late;
      plan.notes.forEach((note, i) => window.fakeMic.play(ids[i], at + note.at));
    },
    [own!, LATE],
  );
  await expect(page.locator('#drillsSay')).toContainText(/right and in time/, { timeout: 25_000 });
  const offsets: (number | null)[] = await page.evaluate(() => JSON.parse(localStorage.getItem('helio:drill-runs:v1') ?? '[]').at(-1)?.offsets ?? []);
  console.log(`timing: with the offset at ${Math.round(own! * 1000)} ms, the Drills run's notes read ${offsets.map((offset) => (offset === null ? '-' : Math.round(offset * 1000))).join(' ')} ms from their clicks`);
  const heard = offsets.filter((offset) => offset !== null).sort((a, b) => a - b);
  expect(heard.length, 'notes heard').toBe(offsets.length);
  expect(Math.abs(heard[heard.length >> 1]) * 1000, 'ms the middle note is from its click').toBeLessThanOrEqual(10);
  // Side by side with the other tests a note is now and then heard late, as in the Drills tests: all but two within 30 ms.
  expect(heard.filter((offset) => Math.abs(offset) <= 0.03).length, 'notes within 30 ms').toBeGreaterThanOrEqual(offsets.length - 2);
});

test('timing: the offset is set by hand, a millisecond at a time or typed, kept to the bar, and Reset goes back to the one measured', async ({ page }) => {
  // Once, so that what's set by hand is still there after a reload.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', 'yes');
    localStorage.setItem('helio:settings:v1', JSON.stringify({ introDone: true, timingMeasured: 0.058 }));
  });
  await page.goto('/');
  await openSettings(page);
  const said = page.locator('#timingSaid');
  const value = page.locator('#timingValue');
  const reset = page.locator('#timingReset');
  await expect(said).toHaveText('Measured from the click.');
  await expect(value).toHaveValue('58');
  await expect(reset).toHaveCount(0);
  expect(await lineAt(page)).toBeCloseTo(0.316, 6);

  await page.locator('#timingUp').click();
  await expect(value).toHaveValue('59');
  await expect(said).toHaveText('Set by you.');
  expect(await saved(page)).toEqual({ own: 0.059, measured: 0.058 });
  await page.locator('#timingDown').click();
  await page.locator('#timingDown').click();
  await expect(value).toHaveValue('57');

  await value.fill('120');
  await value.blur();
  expect((await saved(page)).own).toBe(0.12);
  expect(await lineAt(page)).toBeCloseTo(0.44, 6);

  // Past either end of the bar, it stops at the end.
  await value.fill('900');
  await value.blur();
  await expect(value).toHaveValue('400');
  await expect(page.locator('#timingUp')).toBeDisabled();
  expect(await lineAt(page)).toBe(1);
  await value.fill('-500');
  await value.blur();
  await expect(value).toHaveValue('-100');
  await expect(page.locator('#timingDown')).toBeDisabled();
  expect(await lineAt(page)).toBe(0);

  // It is kept.
  await page.reload();
  await openSettings(page);
  await expect(value).toHaveValue('-100');

  await reset.click();
  await expect(value).toHaveValue('58');
  await expect(said).toHaveText('Measured from the click.');
  await expect(reset).toHaveCount(0);
  expect(await saved(page)).toEqual({ own: null, measured: 0.058 });
});

test('timing: through speakers a Drills run measures the offset from its own click, Settings shows it, and an offset set by hand is left alone', async ({ page }) => {
  await loopBack(page);
  await page.addInitScript(() => localStorage.setItem('helio:drills:v1', JSON.stringify({ pattern: '1234', fret: 1, notes: 'quarters', ladder: false, bpm: 120 })));
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  const start = page.locator('#drillsStart');
  const run = async () => {
    await start.click();
    await expect(page.locator('#drillsWhere')).toHaveText(/^Note [4-9] /, { timeout: 12_000 });
    await start.click();
    await expect(start).toContainText('Start');
  };
  await run();
  const { own, measured } = await saved(page);
  console.log(`timing: through speakers, a Drills run measured the offset as ${measured === null ? 'nothing' : `${(measured * 1000).toFixed(1)} ms`}`);
  expect(own).toBeNull();
  expect(measured, 'seconds: the loop, less what the browser makes of it').toBeGreaterThan(0);
  expect(measured).toBeLessThan(0.15);

  await openSettings(page);
  await expect(page.locator('#timingSaid')).toHaveText('Measured from the click.');
  expect(await shown(page)).toBe(Math.round(measured! * 1000));

  // Set by hand, it is the player's: a run no longer measures.
  await page.locator('#timingUp').click();
  await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem('helio:settings:v1') ?? '{}');
    localStorage.setItem('helio:settings:v1', JSON.stringify({ ...settings, timingMeasured: 0.001 }));
  });
  await page.locator('#settingsClose').click();
  await expect(page.locator('#settingsDialog')).toBeHidden();
  await run();
  expect((await saved(page)).measured, 'not measured again').toBe(0.001);
});

test('timing: the section fits a 375 px screen, with the line at either end and while a calibration runs', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(() => localStorage.setItem('helio:settings:v1', JSON.stringify({ introDone: true, timingOffset: -0.1 })));
  await page.goto('/');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await openSettings(page);
  const section = page.locator('#timingSection');
  /** Every part of the section inside it, and nothing spilling out of its own box. */
  const fits = async (what: string) => {
    await section.scrollIntoViewIfNeeded();
    const out = await section.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return [el, ...el.querySelectorAll('*')].flatMap((part) => {
        const { left, right } = part.getBoundingClientRect();
        const name = part.id || part.textContent?.trim().slice(0, 20);
        if (left < box.left - 0.5 || right > box.right + 0.5) return [`${name} runs out of the section`];
        if (part.clientWidth > 0 && part.scrollWidth > part.clientWidth + 1) return [`${name} spills out of its box`];
        return [];
      });
    });
    expect(out, what).toEqual([]);
    expect(await page.locator('#settingsDialog .modal-body').evaluate((el) => el.scrollWidth - el.clientWidth), `${what}: Settings doesn't scroll sideways`).toBe(0);
  };
  await expect(page.locator('#timingValue')).toHaveValue('-100');
  await fits('the line at the left end');
  await page.locator('#timingValue').fill('400');
  await page.locator('#timingValue').blur();
  await fits('the line at the right end');
  await page.locator('#timingCalibrate').click();
  await expect(page.locator('#timingSaid')).toHaveText('Pick one note on every click. 0 heard.', { timeout: 10_000 });
  await fits('while a calibration runs');
  await page.locator('#timingCalibrate').click();
  await expect(page.locator('#timingSaid')).toHaveText('Set by you.');
});
