// Opens the real docs/ directory, as GitHub Pages (http) and Electron (file) do.
const { test, expect } = require('@playwright/test');
const { once } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DOCS = path.join(__dirname, '..', 'docs');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const BASE = '/electron_reversi4color/'; // A project page lies in a subdirectory.
const urls = { file: pathToFileURL(path.join(DOCS, 'index.html')).href };
let server;

test.beforeAll(async () => {
  server = http
    .createServer((request, response) => {
      const { pathname } = new URL(request.url, 'http://localhost');
      const file = path.join(DOCS, pathname === BASE ? 'index.html' : pathname.slice(BASE.length));
      if (!pathname.startsWith(BASE) || !fs.existsSync(file)) return response.writeHead(404).end();
      response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
      response.end(fs.readFileSync(file));
    })
    .listen(0, '127.0.0.1');
  await once(server, 'listening');
  urls.http = `http://127.0.0.1:${server.address().port}${BASE}`;
});
test.afterAll(() => server.close());

for (const kind of ['http', 'file']) {
  test.describe(kind, () => {
    test.skip(({ browserName }) => kind === 'file' && browserName !== 'chromium', 'Electron is Chromium');
    let problems;
    let dialogs;
    test.beforeEach(() => {
      problems = [];
      dialogs = [];
    });
    test.afterEach(() => expect(problems, 'errors, or requests to a server').toEqual([]));

    async function open(page, setting = {}) {
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('request', (request) => {
        const own = request.url().startsWith(kind === 'http' ? urls.http : 'file:');
        if (!own) problems.push(request.url());
      });
      page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
      page.on('response', (response) => {
        if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
      });
      page.on('dialog', async (dialog) => {
        dialogs.push(dialog.message());
        await dialog.accept();
      });
      await page.addInitScript((values) => {
        document.addEventListener('DOMContentLoaded', () => {
          if (localStorage.getItem('appSetting2')) return;
          localStorage.setItem('appSetting2', JSON.stringify({ ...new ReversiSetting(), mGameSpd: 0, mEndAnim: 0, ...values }));
        });
      }, setting);
      await page.goto(urls[kind]);
      await idle(page);
    }

    const idle = (page) => page.waitForFunction(() => reversiPlay.mPlayLock === 0 || reversiPlay.mGameEndSts === 1);
    const legal = (page) => page.locator('.cell_back_blue, .cell_back_red, .cell_back_magenta');

    test('one person plays a whole game against the CPUs', async ({ page }) => {
      await open(page, { mMode: 0, mType: 1, mPlayer: 4 });
      await expect(page.locator('.square-wrapper')).toHaveCount(64);
      for (let move = 0; move < 60 && (await page.evaluate(() => reversiPlay.mGameEndSts)) === 0; move++) {
        await legal(page).first().click();
        await idle(page);
      }
      await expect.poll(() => dialogs.at(-1)).toMatch(/^ゲーム終了\nプレイヤー1 = \d+ .*(勝ち|負け|引き分け)です。$/);
    });

    test('four people take turns', async ({ page }) => {
      await open(page, { mMode: 1 });
      await expect(page.locator('.cur_sts_msg')).toHaveText('プレイヤー1 = 4 プレイヤー2 = 4 プレイヤー3 = 4 プレイヤー4 = 4');
      for (const player of [1, 2, 3, 4]) {
        await expect(page.locator('.cur_col_msg')).toContainText(`プレイヤー${player}`);
        await legal(page).first().click();
        await idle(page);
      }
      await expect(page.locator('.stone_black, .stone_white, .stone_blue, .stone_red')).toHaveCount(20);
    });

    test('the settings dialog changes the board, and a reload keeps it', async ({ page }) => {
      await open(page);
      await page.locator('.setting').click();
      await page.locator('#mMasuCntMenu label', { hasText: '10' }).click();
      // Most other themes load a font from Google.
      await page.locator('#mTheme label', { hasText: 'Slate' }).click();
      await page.locator('#appMenuModal .btn-primary').click();
      await expect(page.locator('#appMenuModal')).toBeHidden();
      await expect(page.locator('.square-wrapper')).toHaveCount(100);
      await page.reload();
      await expect(page.locator('.square-wrapper')).toHaveCount(100);
      await expect(page.locator('head link[href*="/theme/Slate/"]')).toHaveCount(1);
    });
  });
}
