// Starts docs/ in the Electron of package.json, as `npm start` does.
// With REVERSI_APP, starts that built app instead and expects REVERSI_VERSION.
const { test, expect, _electron } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

test('a game goes on after the app was closed', async () => {
  const testInfo = test.info();
  const problems = [];
  const built = process.env.REVERSI_APP;
  const docs = testInfo.outputPath('リバーシ %20 #1'); // The app may be in any folder.
  if (!built) fs.cpSync(path.join(__dirname, '..', 'docs'), docs, { recursive: true });
  const profile = testInfo.outputPath('profile');
  // The app checks for a new release once a day. This check was just now, so the app must not connect to anything.
  if (built) {
    fs.mkdirSync(profile, { recursive: true });
    fs.writeFileSync(path.join(profile, 'updates.json'), JSON.stringify({ auto: true, lastCheck: Date.now() }));
  }
  const netLog = testInfo.outputPath('net-log.json');
  async function launch() {
    const app = await _electron.launch({
      executablePath: built || require('../node_modules/electron'),
      // The sandbox of Chromium needs rights that CI does not have. An installed app must start with it.
      args: [...(process.env.CI && !built ? ['--no-sandbox'] : []), `--user-data-dir=${profile}`, `--log-net-log=${netLog}`, ...(built ? [] : [docs])],
    });
    const page = await app.firstWindow();
    // The page asks for its theme after the load event. A reload or the end of the app would cancel that, which counts as a problem.
    const ready = async () => {
      await expect(page.locator('.reversi_field')).toHaveAttribute('data-busy', 'false', { timeout: 15_000 });
      await page.waitForFunction(() => document.querySelector('link[href*="/css/theme/"]')?.sheet);
    };
    await ready();
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('request', (request) => {
      if (!request.url().startsWith('file:')) problems.push(request.url());
    });
    page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
    await page.reload(); // The page was loading before these listeners were there.
    await ready();
    return { app, page };
  }
  const stones = (page) => page.locator('.stone_black, .stone_white, .stone_blue, .stone_red');

  const first = await launch();
  if (built) expect(await first.app.evaluate(({ app }) => app.getVersion())).toBe(process.env.REVERSI_VERSION);
  await expect(stones(first.page)).toHaveCount(16);
  expect(await first.page.evaluate(() => typeof require)).toBe('undefined');
  await first.page.locator('.cell_back_blue, .cell_back_red').first().click();
  await expect(stones(first.page)).toHaveCount(20, { timeout: 15_000 }); // The three CPUs have answered.
  await expect(first.page.locator('.reversi_field')).toHaveAttribute('data-busy', 'false', { timeout: 15_000 });
  const score = await first.page.locator('.cur_sts_msg').textContent();
  await first.app.close();
  // The page events above do not show what Electron itself requests, such as its spelling dictionaries.
  const log = fs.readFileSync(netLog, 'utf8');
  expect(log).toContain('"constants"');
  expect([...new Set(log.match(/"url":"(?:https?|wss?):[^"]+/g))]).toEqual([]);

  const second = await launch();
  await expect(second.page.locator('.cur_sts_msg')).toHaveText(score);
  await expect(stones(second.page)).toHaveCount(20);
  await second.app.close();
  expect(problems).toEqual([]);
});
