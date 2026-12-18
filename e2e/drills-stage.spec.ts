/** Drills: the stage round the walk: notes piled on the neck, the stage's line and the ladder's rows, and its Legend. */
import { test, expect } from './fixtures.ts';

test("drills: a place the walk plays three times piles its notes whole on the neck, which doesn't scroll up and down, on a desktop or a short phone", async ({ page }) => {
  await page.goto('/#drills');
  const wrap = page.locator('#drillsStage .neck-wrap');
  const scroll = () => wrap.evaluate((el) => el.scrollHeight - el.clientHeight);
  /**
   * A whole preview, watched frame by frame until its piles have slid back: the most the neck could
   * scroll up and down, the furthest a square passed its foot, and the deepest a note on the low E
   * sat behind the one in front.
   */
  const watchPreview = () =>
    page.evaluate(
      () =>
        new Promise<{ scroll: number; past: number; behind: number }>((resolve) => {
          const neck = document.querySelector('#drillsStage .neck-wrap')!;
          const button = document.getElementById('drillsPreview')!;
          const worst = { scroll: 0, past: -1000, behind: 0 };
          let over = 0; // when the preview ended
          button.click();
          const frame = (at: number) => {
            const foot = neck.getBoundingClientRect().bottom;
            const squares = [...neck.querySelectorAll<HTMLElement>('.walk-dot')];
            worst.scroll = Math.max(worst.scroll, neck.scrollHeight - neck.clientHeight);
            worst.past = Math.max(worst.past, ...squares.map((square) => square.getBoundingClientRect().bottom - foot));
            worst.behind = Math.min(worst.behind, ...squares.filter((square) => square.title.startsWith('low E')).map((square) => Number(square.style.getPropertyValue('--depth'))));
            if (button.getAttribute('aria-pressed') !== 'true') over ||= at;
            if (over && at - over > 300) resolve(worst);
            else requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        }),
    );

  // On a desktop, under the pattern's name at its longest, the diagonal reversed and mirrored comes back over the low E twice. That name
  // leaves the neck of a short phone a few px short before a run (an accepted limit), so there the walk up the neck from fret 7, reversed,
  // plays the low E's fret 9 three times across. Either way the notes played there sit two steps down from the one in front.
  for (const [what, width, height, pattern, fret, name] of [
    ['a desktop', 1280, 720, '1234.0123rm', 5, 'Spider walk 1 2 3 4 diagonal reversed mirrored from fret 5'],
    ['a short phone', 320, 568, '1234ru', 7, 'Spider walk 1 2 3 4 reversed up the neck from fret 7'],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(([pattern, fret]) => localStorage.setItem('helio:drills:v1', JSON.stringify({ spider: { pattern, fret, notes: 'sixteenths', bpm: 60 }, ladder: false })), [pattern, fret] as const);
    await page.reload();
    await expect(page.locator('#micBadge')).toHaveText('Listening');
    await expect(page.locator('#drillsWhere')).toHaveText(name);
    expect(await scroll(), `on ${what}, before a run`).toBe(0);
    const worst = await watchPreview();
    expect(worst.behind, 'two notes behind the one in front, on the low E').toBe(-2);
    expect(worst.scroll, `on ${what}, through a preview`).toBe(0);
    expect(worst.past, `on ${what}, no square is cut off at the neck's foot`).toBeLessThanOrEqual(0.5);
  }
});

test("drills: the stage's line sets a walk's facts apart, the shape and each way back at its mark, and has the tempo under it when that doesn't fit beside it, the legend at the top right whatever its length; a ladder's row has a fact at each corner", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('helio:drills:v1'))
      localStorage.setItem('helio:drills:v1', JSON.stringify({ pattern: '1234.0123rm', fret: 5, notes: 'sixteenths', ladder: true, bpm: 60, advanced: false, orders: [] }));
  });
  await page.goto('/#drills');
  const where = page.locator('#drillsWhere');
  /** Where the top line's parts are: each fact of the walk's, the tempo and notes, and the legend. */
  const laidOut = () =>
    page.evaluate(() => {
      const box = (el: Element) => el.getBoundingClientRect();
      const where = document.getElementById('drillsWhere')!;
      const facts = [...where.children].map(box);
      const [meter, legend, top] = [box(document.getElementById('drillsMeter')!), box(document.getElementById('drillsLegend')!), box(document.querySelector('.drills-top')!)];
      const middle = (rect: DOMRect) => rect.top + rect.height / 2;
      return {
        tallest: Math.max(...facts.map((fact) => fact.height)), // a fact broken over two lines is twice a line tall
        whereBottom: box(where).bottom,
        factsEnd: Math.max(...facts.map((fact) => fact.right)) - top.left,
        whereMiddle: middle(box(where)),
        meter: { left: meter.left - top.left, top: meter.top, middle: middle(meter) },
        legend: { left: legend.left - top.left, right: top.right - legend.right, top: legend.top - top.top, level: middle(legend) - middle(facts[0]) },
      };
    });
  /** The legend at the line's top right, its middle level with the line's first fact. */
  const legendAtTopRight = (top: Awaited<ReturnType<typeof laidOut>>, when: string) => {
    expect(Math.abs(top.legend.right), `the legend at the end, ${when}`).toBeLessThan(1);
    expect(Math.abs(top.legend.top), `the legend at the top, ${when}`).toBeLessThan(1);
    expect(Math.abs(top.legend.level), `the legend level with the line's first fact, ${when}`).toBeLessThan(1);
  };

  // A walk across strings, reversed and mirrored: each fact whole, the shape's and the ways back's at their marks.
  await page.setViewportSize({ width: 1100, height: 900 });
  await expect(where).toHaveText('Spider walk 1 2 3 4 diagonal reversed mirrored from fret 5');
  await expect(where.locator('span', { hasText: 'diagonal' }).locator('.shape-mark'), "the shape's drawing before its name").toBeVisible();
  for (const way of ['reversed', 'mirrored']) await expect(where.locator('span', { hasText: way }).locator('svg'), `the icon before ${way}`).toBeVisible();

  // Too long to fit beside the tempo: the tempo and notes under its start, the legend still at the top right.
  let top = await laidOut();
  expect(top.tallest, 'each fact on one line').toBeLessThan(24);
  expect(top.meter.top, 'the tempo and notes under the line').toBeGreaterThanOrEqual(top.whereBottom);
  expect(top.meter.left, 'the tempo at the start').toBeLessThan(1);
  legendAtTopRight(top, 'beside a long line');

  // On a small phone the facts take the lines they need, none of them broken, beside the legend.
  await page.setViewportSize({ width: 320, height: 568 });
  top = await laidOut();
  expect(top.tallest, 'each fact on one line, on a small phone').toBeLessThan(24);
  expect(top.factsEnd, 'no fact under the legend, on a small phone').toBeLessThanOrEqual(top.legend.left);
  expect(top.meter.top, 'the tempo and notes under the facts').toBeGreaterThanOrEqual(top.whereBottom);
  legendAtTopRight(top, 'on a small phone');

  // Up the neck, said as a fact of its own, before the fret: the same.
  const walk = page.locator('#drillsWalk');
  await walk.getByRole('button', { name: 'Up the neck' }).click();
  await expect(where).toHaveText('Spider walk 1 2 3 4 diagonal reversed mirrored up the neck from fret 5');
  top = await laidOut();
  expect(top.tallest, 'each fact on one line, up the neck').toBeLessThan(24);
  expect(top.factsEnd, 'no fact under the legend, up the neck').toBeLessThanOrEqual(top.legend.left);
  legendAtTopRight(top, 'up the neck, on a small phone');
  await walk.getByRole('button', { name: 'In place' }).click();

  // The row of the ladder picked: the order over the fret at the left, the tempo over the note value at the right.
  await page.setViewportSize({ width: 1100, height: 900 });
  const row = page.locator('#drillsLadders button[aria-pressed="true"]');
  await expect(row).toHaveText('1 2 3 4 Diagonal Reversed Mirrored fret 5 sixteenths 60 bpm');
  const corners = await row.evaluate((button) => {
    /** Where a part's text is, which is narrower than the room the part has. */
    const box = (name: string) => {
      const text = document.createRange();
      text.selectNodeContents(button.querySelector(`.ladder-${name}`)!);
      return text.getBoundingClientRect();
    };
    const [order, fret, notes, bpm] = ['order', 'fret', 'notes', 'bpm'].map(box);
    return { left: fret.left - order.left, right: bpm.right - notes.right, under: fret.top - order.bottom, level: notes.top - fret.top, apart: notes.left - fret.right };
  });
  expect(Math.abs(corners.left), 'the fret under the order').toBeLessThan(1);
  expect(Math.abs(corners.right), 'the note value under the tempo').toBeLessThan(1);
  expect(corners.under, 'the fret on the second line').toBeGreaterThanOrEqual(0);
  expect(Math.abs(corners.level), 'the note value on the fret’s line').toBeLessThan(1);
  expect(corners.apart, 'the fret and the note value at the row’s two ends').toBeGreaterThan(60);

  // The plain walk fits: one line, the tempo and notes level with it, at the right with the legend.
  await page.locator('#drillsPattern').getByRole('button', { name: '1 2 3 4' }).click();
  await expect(where, 'an order picked keeps Reverse').toHaveText('Spider walk 1 2 3 4 reversed from fret 5');
  await page.locator('label.switch', { has: page.locator('#drillsReverse') }).click();
  await expect(where).toHaveText('Spider walk 1 2 3 4 from fret 5');
  top = await laidOut();
  expect(Math.abs(top.meter.middle - top.whereMiddle), 'the tempo level with the walk').toBeLessThan(8);
  expect(top.meter.left, 'the tempo after the walk').toBeGreaterThan(top.factsEnd);
  legendAtTopRight(top, 'beside the plain walk');
});

test('drills: the Legend on the neck’s card opens what its notes and colours mean, and a click elsewhere closes it', async ({ page }) => {
  await page.goto('/#drills');
  const legend = page.locator('#drillsStage #drillsLegend');
  const key = page.locator('#drillsLegendPopover');
  await expect(key, 'hidden until the button is pressed').toBeHidden();
  await legend.click();
  await expect(key.locator('.legend-label'), "the stage's three parts and the colours, each named").toHaveText(['Neck', 'Tab', 'Map', 'Timing']);
  // Each item a swatch, a digit on those drawn with one, then what it means.
  await expect(key.getByRole('list', { name: 'Neck' }).locator('li')).toHaveText([
    '1Order in its group of four',
    'ringUnder each fret: the finger that plays it',
    '1Play now',
    'Under your fingers',
    '1Other groups',
    'Once a run is over: every note there right and in time',
    "2Or how many weren't, coloured as the worst",
  ]);
  await expect(key.locator('.key-swatch.ok .icon'), 'the tick drawn as on the neck').toHaveCount(1);
  await expect(key.getByRole('list', { name: 'Tab' }).locator('li')).toHaveText(['5Fret, on its string', '5The note to play, in the box on the line']);
  // The tab's swatches are drawn as its marks are, but laid out in the list, each before its words, not placed as the stage's own.
  const inLine = await key
    .getByRole('list', { name: 'Tab' })
    .locator('li')
    .evaluateAll((items) =>
      items.map((li) => {
        const words = document.createRange();
        words.selectNodeContents(li.lastChild!);
        return li.querySelector('.key-swatch')!.getBoundingClientRect().right < words.getBoundingClientRect().left;
      }),
    );
  expect(inLine, 'each swatch before its words').toEqual([true, true]);
  await expect(key.getByRole('list', { name: 'Map' }).locator('li')).toHaveText(['A group of four, coloured once played', 'The group on the line']);
  await expect(key.getByRole('list', { name: 'Timing' }).locator('li')).toHaveText(['Within 30 ms', 'Within 60 ms', 'Early or late', 'Wrong note', 'Not heard']);
  await expect(key).toContainText('A run is clean with 90% of its notes right');
  await page.locator('#drillsLadderHeading').click();
  await expect(key).toBeHidden();
  await expect(legend).toHaveAttribute('aria-expanded', 'false');
});

test('drills: Show, under the stage, has Fingers, on to start with: the finger for each fret named under the neck, the walk\'s from where the hand is and a scale\'s box\'s; off, the names and their line of the Legend go, during a run too, and it stays off after a reload', async ({
  page,
}) => {
  await page.goto('/#drills');
  const names = page.locator('#drillsNeck .neck-finger');
  const fingers = page.locator('#drillsShowFingers');
  const wrap = page.locator('#drillsStage .neck-wrap');
  await expect(page.locator('#drillsShowLabel'), 'in the card under the stage, with the tempo').toHaveText('Show');
  await expect(page.locator('#drillsView .run-options #drillsShowFingers')).toHaveCount(1);
  await expect(fingers).toBeChecked();
  // The walk from fret 5, its neck frets 4 to 9: a finger a fret from the index finger's.
  await expect(names).toHaveText(['', 'index', 'middle', 'ring', 'pinky', '']);
  expect(await wrap.evaluate((el) => el.scrollHeight - el.clientHeight), "the names don't make the neck scroll up and down").toBe(0);
  // Up the neck, the names are where the hand is: brought to the walk's second time across, a fret up.
  await page.locator('#drillsWalk').getByRole('button', { name: 'Up the neck' }).click();
  await expect(names.filter({ hasText: /./ })).toHaveText(['index', 'middle', 'ring', 'pinky']);
  const under = () => page.locator('#drillsNeck').evaluate((neck) => {
    const frets = [...neck.querySelectorAll('.neck-no')].map((no) => no.textContent);
    return [...neck.querySelectorAll('.neck-finger')].flatMap((name, i) => (name.textContent ? [`${frets[i]} ${name.textContent}`] : []));
  });
  expect(await under()).toEqual(['5 index', '6 middle', '7 ring', '8 pinky']);
  await page.locator('#drillsMap').focus();
  await page.keyboard.press('PageUp');
  await expect.poll(under, 'the second time across').toEqual(['6 index', '7 middle', '8 ring', '9 pinky']);
  await page.locator('#drillsWalk').getByRole('button', { name: 'In place' }).click();

  // Off: no names, and the Legend doesn't explain them.
  await fingers.uncheck();
  await expect(names).toHaveCount(0);
  await page.locator('#drillsLegend').click();
  await expect(page.locator('#drillsLegendPopover').getByRole('list', { name: 'Neck' }).locator('li').nth(1)).toHaveText('1Play now');
  await page.keyboard.press('Escape');
  await page.locator('#drillsBox').getByRole('button', { name: /^Box 2,/ }).click();
  await expect(page.locator('#drillsStage')).toHaveAttribute('aria-label', 'Scale');
  await expect(names, "nor a scale's").toHaveCount(0);

  // On again during a run, which goes on.
  await page.locator('#drillsStart').click();
  await expect(page.locator('#drillsStage')).toHaveClass(/running/);
  await fingers.check();
  await expect(names).toHaveText(['', 'reach', 'index', 'middle', 'ring', 'pinky', '']);
  await expect(page.locator('#drillsStage'), 'the run is left as it is').toHaveClass(/running/);
  await fingers.uncheck();
  await page.locator('#drillsStart').click();
  await expect(page.locator('#drillsStage')).not.toHaveClass(/running/);

  await page.reload();
  await expect(fingers, 'kept').not.toBeChecked();
  await expect(names).toHaveCount(0);
});
