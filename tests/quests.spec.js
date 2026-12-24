import { test, expect } from './campus.js';

/** Goes to the current quest step, does it and clicks through the conversation. */
async function doStep(campus, page) {
  await campus.placeAt(await page.evaluate(() => __game.quests.at));
  await campus.play(0.2);
  await expect(page.locator('#qp')).toBeVisible();
  await page.keyboard.press('g');
  await campus.play(3); // some steps take a moment, such as printing
  await expect(page.locator('#dlg')).toBeVisible();
  while (await page.locator('#dlg').isVisible()) await page.keyboard.press('g');
}

test('all three quests can be finished', async ({ campus, page }) => {
  await campus.enter();
  await campus.play(2);
  await expect(page.locator('#q1')).toHaveText('Quest 1 of 3');
  await doStep(campus, page);
  expect((await campus.saved()).quest).toEqual([0, 1]);
  await doStep(campus, page);
  expect((await campus.saved()).quest).toEqual([1, 0]);

  await campus.play(5);
  await doStep(campus, page);
  await doStep(campus, page);
  expect((await campus.saved()).quest).toEqual([2, 0]);

  await campus.play(5);
  await doStep(campus, page);
  await doStep(campus, page);
  await page.evaluate(() => {
    const { quests, me, tick } = __game;
    for (let s = quests.run.s; quests.run; s += 2) {
      [me.x, me.z] = quests.lapAt(s);
      tick(0.05);
    }
  });
  await expect(page.locator('#d2')).toHaveText(/^Phew… done!/);
  await page.keyboard.press('g');
  expect((await campus.saved()).quest).toEqual([3, 0]);
  await campus.play(5);
  await expect(page.locator('#b1')).toHaveText('All three quests complete');
  await expect(page.locator('#qst')).toBeHidden();
});

test('cutting across the infield does not count as running', async ({ campus, page }) => {
  await campus.enter({ quest: [2, 1] });
  await campus.play(2);
  await doStep(campus, page);
  const start = await page.evaluate(() => __game.quests.run.s);
  await page.evaluate(() => {
    const { quests, me, tick } = __game;
    const [a, b] = [quests.lapAt(20), quests.lapAt(230)];
    me.x = (a[0] + b[0]) / 2;
    me.z = (a[1] + b[1]) / 2;
    tick(0.05);
  });
  expect(await page.evaluate(() => __game.quests.run.s)).toBe(start);
  await expect(page.locator('#n1')).toHaveText('Return to the blue track');
});

test('the quests can be restarted from the settings', async ({ campus, page }) => {
  await campus.enter({ quest: [1, 1] });
  await page.locator('#st').click();
  await page.locator('#rq').click();
  expect((await campus.saved()).quest).toEqual([0, 0]);
  await expect(page.locator('#set')).toBeHidden();
});
