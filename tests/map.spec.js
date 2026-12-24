import { test, expect } from './campus.js';

test('M opens the map, Escape closes it', async ({ campus, page }) => {
  await campus.enter();
  await page.keyboard.press('m');
  await expect(page.locator('#big')).toBeVisible();
  await expect(page.locator('#bn')).toHaveText('Teleport points 0 / 17');
  await page.keyboard.press('Escape');
  await expect(page.locator('#big')).toBeHidden();
});

test('a teleport point is activated on foot and can then be used from the map', async ({ campus, page }) => {
  await campus.enter({ quest: [3, 0] });
  const point = await page.evaluate(() => {
    const { x, z, id } = __game.map.WP[1];
    return { x: x + 2, z, id };
  });
  await campus.placeAt(point);
  await campus.play(0.2);
  await expect(page.locator('#pt')).toHaveText('Activate teleport point');
  await page.keyboard.press('g');
  expect((await campus.saved()).wp).toEqual([point.id]);

  await campus.placeAt(await campus.landmark(0));
  await page.evaluate(() => {
    __game.map.open();
    __game.map.pick(__game.map.places.find((place) => place.w === __game.map.WP[1]));
  });
  await page.locator('#sgo').click();
  await expect
    .poll(async () => {
      const [x, , z] = await campus.player();
      return Math.hypot(x - point.x, z - point.z);
    })
    .toBeLessThan(12);
});

test('guidance waits for the route grid without stopping the page', async ({ campus, page }) => {
  await campus.enter({ quest: [3, 0] });
  const pathAtOnce = await page.evaluate(() => {
    const { map, guidance, nav, me } = __game;
    guidance.start(map.places.find((place) => place.lm && place.l.i === 5));
    return nav.path(me.x, me.z);
  });
  expect(pathAtOnce).toBeNull();
  await campus.play(0.1);
  await expect(page.locator('#n1')).not.toHaveText(/No walking route/);
  await expect(page.locator('#n2')).toHaveText('Public Teaching Building');

  await page.waitForFunction(() => __game.nav.ready, null, { timeout: 60_000 });
  await campus.play(0.5);
  await expect(page.locator('#n3')).toHaveText(/min on foot/);
});

test('every landmark can be reached on foot from the start', async ({ campus, page }) => {
  await campus.enter({ quest: [3, 0] });
  const unreachable = await page.evaluate(() => {
    const { LM, nav, me } = __game;
    nav.build();
    return LM.filter((l) => {
      nav.go(l);
      return !nav.path(me.x, me.z);
    }).map((l) => l.en);
  });
  expect(unreachable).toEqual([]);
});
