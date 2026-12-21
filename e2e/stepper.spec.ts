import { test, expect } from './fixtures.ts';

// The library's Stepper: a number typed or stepped. Its own states in the gallery (ui.html), then in the views.

test('stepper: a number is typed in its box, kept on Enter or on leaving, and no further than a limit', async ({ page }) => {
  await page.goto('/ui.html');
  const tempo = page.locator('#galleryTempo');
  await expect(page.getByRole('spinbutton', { name: 'Tempo' }).first()).toHaveValue('40');
  await expect(tempo, 'read out with its unit').toHaveAttribute('aria-valuetext', '40 bpm');
  await expect(page.locator('.stepper:has(#galleryTempo) .stepper-value'), 'the unit is in the box').toHaveText('bpm');
  await expect(page.locator('#gallerySlower')).toBeDisabled();
  await expect(page.locator('#gallerySlower')).toHaveAttribute('title', '40 bpm at the least');

  // A click picks the whole number, so what is typed takes its place. One between the buttons' steps is kept as typed.
  await tempo.click();
  await page.keyboard.type('93');
  await page.keyboard.press('Enter');
  await expect(tempo).toHaveValue('93');
  await expect(tempo, 'Enter leaves the field').not.toBeFocused();
  // The buttons step from where it stands.
  await page.locator('#galleryFaster').click();
  await expect(tempo).toHaveValue('98');

  // Leaving the field keeps it too. Past a limit, it's the limit.
  await tempo.fill('500');
  await tempo.blur();
  await expect(tempo).toHaveValue('160');
  await expect(page.locator('#galleryFaster')).toBeDisabled();
  await tempo.fill('3');
  await tempo.blur();
  await expect(tempo).toHaveValue('40');

  // Escape puts back the number it had, and nothing typed leaves it.
  await tempo.click();
  await page.keyboard.type('120');
  await page.keyboard.press('Escape');
  await expect(tempo).toHaveValue('40');
  await tempo.fill('');
  await tempo.blur();
  await expect(tempo).toHaveValue('40');

  // Only a number's characters are taken. Up and Down step from what is typed, as the buttons do.
  await tempo.click();
  await page.keyboard.type('1x2 0');
  await expect(tempo).toHaveValue('120');
  await page.keyboard.press('ArrowUp');
  await expect(tempo).toHaveValue('125');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(tempo).toHaveValue('115');
});

test('stepper: words before the number and a unit after it, a time to a tenth, and typing turned off', async ({ page }) => {
  await page.goto('/ui.html');
  const fret = page.locator('#galleryFret');
  await expect(fret).toHaveAttribute('aria-valuetext', 'Fret 5');
  await expect(page.locator('#galleryTimes'), 'a sign sits against the number').toHaveAttribute('aria-valuetext', '3×');
  // A press on the words is a press on the number.
  await page.locator('.stepper:has(#galleryFret) .stepper-value').getByText('Fret').click();
  await expect(fret).toBeFocused();

  const seconds = page.locator('#gallerySeconds');
  await expect(seconds).toHaveValue('4.0');
  await seconds.fill('4.26');
  await seconds.blur();
  await expect(seconds).toHaveValue('4.3');
  await seconds.fill('2,5'); // a comma for the point
  await seconds.blur();
  await expect(seconds).toHaveValue('2.5');

  // Stepped only: the buttons and the arrow keys move it, and nothing is typed.
  const stepped = page.locator('#galleryStepped');
  await expect(stepped).not.toBeEditable();
  await page.locator('.stepper:has(#galleryStepped)').getByRole('button', { name: 'Higher fret' }).click();
  await expect(stepped).toHaveValue('6');
  await stepped.focus();
  await page.keyboard.press('ArrowUp');
  await expect(stepped).toHaveValue('7');

  // Disabled: neither the number nor a button.
  const off = page.locator('.stepper:has(#galleryStepperOff)');
  await expect(page.locator('#galleryStepperOff')).toBeDisabled();
  await expect(off.getByRole('button', { name: 'Slower' })).toBeDisabled();
  await expect(off.getByRole('button', { name: 'Faster' })).toBeDisabled();
});

test("stepper: in the views a number typed is kept as typed and saved, off the buttons' steps too", async ({ page }) => {
  const settings = () => page.evaluate(() => JSON.parse(localStorage.getItem('helio:settings:v1') ?? '{}'));

  // Rhythm's tempo steps by 5.
  await page.goto('/#rhythm');
  const bpm = page.locator('#bpmValue');
  await expect(bpm).toHaveAccessibleName('Tempo');
  await bpm.fill('93');
  await bpm.blur();
  await expect(bpm).toHaveValue('93');
  expect((await settings()).bpm).toBe(93);
  await page.locator('#bpmUp').click();
  await expect(bpm).toHaveValue('98');

  // Chords' time for a chord steps by half a second.
  await page.goto('/');
  const time = page.locator('#timeValue');
  await time.fill('4.3');
  await time.blur();
  await expect(time).toHaveValue('4.3');
  expect((await settings()).timeLimit).toBe(4.3);
  // Typed in, Space is no start: Enter leaves the field, and then it is.
  await time.click();
  await page.keyboard.type('2.7');
  await page.keyboard.press('Enter');
  await expect(time).toHaveValue('2.7');
  await expect(time).not.toBeFocused();

  // Drills' tempo, off the ladder, and the fret the walk starts on.
  await page.goto('/#drills');
  await expect(page.locator('#micBadge')).toHaveText('Listening');
  await page.locator('#drillsView .drills-ladder label.switch').click();
  const tempo = page.locator('#drillsTempo');
  await tempo.fill('101');
  await tempo.blur();
  await expect(tempo).toHaveValue('101');
  const fret = page.locator('#drillsFret');
  await expect(fret).toHaveAttribute('aria-valuetext', 'Fret 5');
  await fret.fill('40');
  await fret.blur();
  await expect(fret, 'as high as the walk fits').not.toHaveValue('40');
  await expect(page.locator('#drillsFretUp')).toBeDisabled();
  await page.reload();
  await expect(tempo).toHaveValue('101');

  // The tuner's reference pitch.
  await page.goto('/#tuner');
  const a4 = page.locator('#a4Value');
  await expect(a4).toHaveAttribute('aria-valuetext', 'A4 = 440 Hz');
  await a4.fill('442');
  await a4.blur();
  await expect(a4).toHaveValue('442');
  expect((await settings()).a4).toBe(442);
});
