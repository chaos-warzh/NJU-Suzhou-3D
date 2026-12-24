// Drives the real page. "?hold=1" stops the game loop, so the tests decide when time passes.
import { test as base, expect } from '@playwright/test';

export { expect };

export class Campus {
  constructor(page) {
    this.page = page;
  }

  /** Loads the page as a returning player with the given saved game. */
  async open(saved = {}) {
    await this.page.addInitScript((state) => {
      if (!localStorage.getItem('njusz')) localStorage.setItem('njusz', JSON.stringify(state));
    }, saved);
    await this.page.goto('/?hold=1&q=0');
    await this.page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 90_000 });
  }

  async enter(saved = {}) {
    await this.open({ on: 1, lang: 'en', ...saved });
    await this.page.evaluate(() => __game.start());
  }

  /** Lets the given number of game seconds pass. */
  async play(seconds) {
    await this.page.evaluate(
      (n) => {
        for (let i = 0; i < n; i++) __game.tick(0.05);
      },
      Math.round(seconds / 0.05),
    );
  }

  async placeAt({ x, z }) {
    await this.page.evaluate(([x, z]) => __game.player.placeAt(x, z), [x, z]);
  }

  landmark(i) {
    return this.page.evaluate((n) => {
      const { x, z, r, en, zh } = __game.LM[n];
      return { x, z, r, en, zh };
    }, i);
  }

  camera() {
    return this.page.evaluate(() => __game.camera.position.toArray());
  }

  player() {
    return this.page.evaluate(() => [__game.me.x, __game.me.y, __game.me.z]);
  }

  /** Distance the player covers in one second, after any earlier movement has settled. */
  async walkedInOneSecond() {
    await this.play(1);
    const [x0, , z0] = await this.player();
    await this.play(1);
    const [x1, , z1] = await this.player();
    return Math.hypot(x1 - x0, z1 - z0);
  }

  async mode() {
    return this.page.locator('#bar [data-m][aria-pressed=true]').getAttribute('data-m');
  }

  saved() {
    return this.page.evaluate(() => JSON.parse(localStorage.getItem('njusz')));
  }
}

export const test = base.extend({
  campus: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await use(new Campus(page));
    expect(errors, 'errors thrown by the page').toEqual([]);
  },
});
