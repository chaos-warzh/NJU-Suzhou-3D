import { expect, test } from '@playwright/test';

test('the game starts without errors when the frame clock is behind', async ({ page }) => {
  // the time given to a frame can be older than performance.now(), above all after a slow first picture
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => request((now) => callback(now - 2000));
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?q=0');
  await page.waitForFunction(() => document.body.dataset.ready === '1');
  const start = await page.evaluate(() => __game.state.time);
  await page.waitForFunction((time) => __game.state.time > time + 0.2, start);
  expect(errors).toEqual([]);
});
