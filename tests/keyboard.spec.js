import { test, expect } from './campus.js';

const GREAT_LAWN = 2;

test.beforeEach(async ({ campus }) => {
  await campus.enter();
  await campus.placeAt(await campus.landmark(GREAT_LAWN));
});

test('W walks, Shift runs, releasing stops', async ({ campus, page }) => {
  await page.keyboard.down('w');
  expect(await campus.walkedInOneSecond()).toBeCloseTo(2, 0);
  await page.keyboard.down('Shift');
  expect(await campus.walkedInOneSecond()).toBeGreaterThan(4);
  await page.keyboard.up('Shift');
  await page.keyboard.up('w');
  expect(await campus.walkedInOneSecond()).toBeLessThan(0.05);
});

test('Space jumps and lands again', async ({ campus, page }) => {
  await campus.play(1);
  const ground = (await campus.player())[1];
  await page.keyboard.down('Space');
  await campus.play(0.2);
  await page.keyboard.up('Space');
  expect((await campus.player())[1]).toBeGreaterThan(ground + 0.4);
  await campus.play(2);
  expect((await campus.player())[1]).toBeCloseTo(ground, 1);
});

test('E, F and T switch the mode and back', async ({ campus, page }) => {
  for (const [key, mode] of [
    ['e', 'bike'],
    ['f', 'fly'],
    ['t', 'tour'],
  ]) {
    await page.keyboard.press(key);
    expect(await campus.mode()).toBe(mode);
    await page.keyboard.press(key);
    expect(await campus.mode()).toBe('walk');
  }
});

test('browser shortcuts are not game keys', async ({ campus, page }) => {
  for (const modifier of ['Meta', 'Control', 'Alt']) {
    for (const key of ['f', 'e', 't', 'p', 'm']) {
      await page.keyboard.down(modifier);
      await page.keyboard.press(key);
      await page.keyboard.up(modifier);
      // checked after every key, because a second key could undo what the first one did
      expect(await campus.mode(), `${modifier}+${key}`).toBe('walk');
      await expect(page.locator('body'), `${modifier}+${key}`).not.toHaveClass(/photo|mapon/);
    }
  }
});

// macOS sends no keyup for a key that is released while Cmd is held
test('Cmd+S without a keyup does not start walking', async ({ campus, page }) => {
  await page.keyboard.down('Meta');
  await page.keyboard.down('s');
  await page.keyboard.up('Meta');
  expect(await campus.walkedInOneSecond()).toBeLessThan(0.05);
});

test('W stops when its keyup is lost while Cmd is held', async ({ campus, page }) => {
  await page.keyboard.down('w');
  await page.keyboard.down('Meta');
  await page.keyboard.up('Meta');
  expect(await campus.walkedInOneSecond()).toBeLessThan(0.05);
});

test('Ctrl lowers the drone, also together with a movement key', async ({ campus, page }) => {
  await page.keyboard.press('f');
  await page.evaluate(() => __game.player.drone.position.set(0, 200, 0));
  await page.keyboard.down('Control');
  await page.keyboard.down('d');
  await campus.play(2);
  const [x, y, z] = await campus.camera();
  expect(y).toBeLessThan(198);
  expect(Math.hypot(x, z)).toBeGreaterThan(5);
});
