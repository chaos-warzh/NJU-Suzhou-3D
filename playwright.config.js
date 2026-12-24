import { defineConfig } from '@playwright/test';

const port = 4173;

export default defineConfig({
  testDir: 'tests',
  timeout: 120_000,
  // every test starts the whole campus in software rendering, which keeps several cores busy
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 1280, height: 720 },
    locale: 'en-US',
    launchOptions: {
      // set CHROMIUM to use an installed browser instead of the one from "npx playwright install chromium"
      executablePath: process.env.CHROMIUM || undefined,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: { command: `node tests/server.mjs ${port}`, port, reuseExistingServer: false },
});
