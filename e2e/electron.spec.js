// Starts docs/ in the Electron of package.json, as `npm start` does.
const { test, expect, _electron } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

test('a game goes on after the app was closed', async () => {
  const testInfo = test.info();
  const problems = [];
  const docs = testInfo.outputPath('リバーシ %20 #1'); // The app may be in any folder.
  fs.cpSync(path.join(__dirname, '..', 'docs'), docs, { recursive: true });
  async function launch() {
    const app = await _electron.launch({
      executablePath: require('../node_modules/electron'),
      // The sandbox of Chromium needs rights that CI does not have.
      args: [...(process.env.CI ? ['--no-sandbox'] : []), `--user-data-dir=${testInfo.outputPath('profile')}`, docs],
    });
    const page = await app.firstWindow();
    await page.waitForLoadState('load'); // The reload below would cancel requests, which counts as a problem.
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('request', (request) => {
      if (!request.url().startsWith('file:')) problems.push(request.url());
    });
    page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
    await page.reload(); // The page was loading before these listeners were there.
    await expect(page.locator('.reversi_field')).toHaveAttribute('data-busy', 'false', { timeout: 15_000 });
    return { app, page };
  }
  const stones = (page) => page.locator('.stone_black, .stone_white, .stone_blue, .stone_red');

  const first = await launch();
  await expect(stones(first.page)).toHaveCount(16);
  expect(await first.page.evaluate(() => typeof require)).toBe('undefined');
  await first.page.locator('.cell_back_blue, .cell_back_red').first().click();
  await expect(stones(first.page)).toHaveCount(20, { timeout: 15_000 }); // The three CPUs have answered.
  await expect(first.page.locator('.reversi_field')).toHaveAttribute('data-busy', 'false', { timeout: 15_000 });
  const score = await first.page.locator('.cur_sts_msg').textContent();
  await first.app.close();

  const second = await launch();
  await expect(second.page.locator('.cur_sts_msg')).toHaveText(score);
  await expect(stones(second.page)).toHaveCount(20);
  await second.app.close();
  expect(problems).toEqual([]);
});
