import { test, expect } from './campus.js';

test('P opens photo mode, Enter takes a photo, Escape leaves', async ({ campus, page }) => {
  await campus.enter();
  await page.keyboard.press('p');
  await expect(page.locator('#ph')).toBeVisible();
  await expect(page.locator('#hud #bar')).toBeHidden();
  await page.locator('#po button', { hasText: 'Wave' }).click();
  await expect(page.locator('#po [aria-pressed=true]')).toHaveText('Wave');
  await page.locator('#shut').click();
  await expect(page.locator('#sm')).toHaveText('Photo taken.');
  await expect(page.locator('#si')).toHaveJSProperty('complete', true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#ph')).toBeHidden();
  await expect(page.locator('#hud #bar')).toBeVisible();
});

test('only movement keys work in drone photo mode', async ({ campus, page }) => {
  await campus.enter();
  await page.keyboard.press('f');
  await page.keyboard.press('p');
  for (const key of ['e', 't', 'n', 'm', 'o', 'g', 'j', 'f']) await page.keyboard.press(key);
  expect(await campus.mode()).toBe('fly');
  await expect(page.locator('body')).toHaveClass(/photo/);
  await expect(page.locator('#big')).toBeHidden();
  await expect(page.locator('#set')).toBeHidden();

  const before = await campus.camera();
  await page.keyboard.down('w');
  await campus.play(1);
  expect(await campus.camera()).not.toEqual(before);
});
