import { test, expect } from './campus.js';

test('a first visit goes through character and language to the campus', async ({ campus, page }) => {
  await campus.open();
  await page.locator('#go').click();
  await expect(page.locator('#ch')).toBeVisible({ timeout: 60_000 });
  await page.locator('[data-w=female]').click();
  await page.locator('#cok').click();
  await page.locator('#lg [data-l=zh]').click();
  await page.locator('#lok').click();
  await expect(page.locator('#hud')).toHaveClass(/on/);
  expect(await campus.saved()).toMatchObject({ on: 1, who: 'female', lang: 'zh' });
});

test('reaching a landmark is shown and remembered', async ({ campus, page }) => {
  await campus.enter({ quest: [3, 0] });
  const library = await campus.landmark(1);
  await campus.placeAt(library);
  await campus.play(0.2);
  await expect(page.locator('#c1')).toHaveText('Library');
  await expect(page.locator('#od')).toHaveText(/^1 of 17 landmarks found/);
  expect((await campus.saved()).done).toEqual([1]);
});

test('settings change the campus and are saved', async ({ campus, page }) => {
  await campus.enter();
  await page.locator('#st').click();
  await page.locator('#se [data-k=summer]').click();
  await page.locator('#we [data-k=rain]').click();
  await page.locator('#tod').fill('20');
  await page.locator('#qu [data-k="1"]').click();
  await expect(page.locator('#tt')).toHaveText('20:00');
  await expect(page.locator('#set [data-k][aria-pressed=true]')).toHaveText([
    'Summer',
    'Rain / snow',
    'Male student',
    'Med',
  ]);
  expect(await campus.saved()).toMatchObject({ pickS: 'summer', hour: 20, q: 1 });
});

test('no settings button is covered, whatever the window width', async ({ campus, page }) => {
  await campus.enter();
  await page.locator('#st').click();
  for (const width of [1440, 1280, 1100, 900, 800, 400]) {
    await page.setViewportSize({ width, height: 800 });
    const covered = await page.evaluate(() => {
      const isCovered = (button) => {
        button.scrollIntoView({ block: 'nearest' });
        const { x, y, width, height } = button.getBoundingClientRect();
        return !button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      };
      return [...document.querySelectorAll('#set button')].filter(isCovered).map((b) => b.textContent);
    });
    expect(covered, `window ${width} px wide`).toEqual([]);
  }
});

test('dragging turns the view', async ({ campus, page }) => {
  await campus.enter();
  const yaw = () => page.evaluate(() => __game.state.yaw);
  const before = await yaw();
  await page.mouse.move(640, 360);
  await page.mouse.move(700, 360);
  expect(await yaw()).toBe(before);
  await page.mouse.down();
  await page.mouse.move(600, 360);
  await page.mouse.up();
  expect(await yaw()).toBeCloseTo(before + 0.52, 2);
});

test('switching to Chinese translates every label', async ({ campus, page }) => {
  await campus.enter();
  const labels = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-i], [data-al]')].map((e) => ({
        key: e.dataset.i ?? e.dataset.al,
        text: e.dataset.i === undefined ? e.getAttribute('aria-label') : e.textContent,
      })),
    );
  expect((await labels()).filter(({ key, text }) => key !== text)).toEqual([]);
  await page.evaluate(() => __game.setLanguage('zh'));
  expect((await labels()).filter(({ text }) => !/[\u4e00-\u9fff]/.test(text))).toEqual([]);
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
});
