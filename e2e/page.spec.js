// Opens the real docs/ directory, as GitHub Pages (http) and Electron (file) do. The page itself is
// tested in reversigo; these tests check it together with docs/local/engine.js.
const { test, expect } = require('@playwright/test');
const { once } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DOCS = path.join(__dirname, '..', 'docs');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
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
    test.beforeEach(() => {
      problems = [];
    });
    test.afterEach(() => expect(problems, 'errors, or requests to a server').toEqual([]));

    const idle = (page) => expect(page.locator('.reversi_field')).toHaveAttribute('data-busy', 'false', { timeout: 15_000 });
    const legal = (page) => page.locator('.cell_back_blue, .cell_back_red');
    const stones = (page) => page.locator('.stone_black, .stone_white, .stone_blue, .stone_red');
    const START = 'プレイヤー1 = 4 プレイヤー2 = 4 プレイヤー3 = 4 プレイヤー4 = 4';

    // open starts the page. stored holds the values that localStorage has at the first visit.
    async function open(page, stored) {
      if (stored) {
        // Another file of the same origin. An init script that uses localStorage would run at every load,
        // and under load Chromium then sometimes showed the page of a file an empty storage after a reload.
        await page.goto(new URL('manifest.json', urls[kind]).href);
        await page.evaluate((values) => {
          for (const [key, value] of Object.entries(values)) localStorage.setItem(key, JSON.stringify(value));
        }, stored);
      }
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('request', (request) => {
        const own = request.url().startsWith(kind === 'http' ? urls.http : 'file:');
        if (request.method() !== 'GET' || !own) problems.push(`${request.method()} ${request.url()}`);
      });
      page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
      page.on('response', (response) => {
        if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
      });
      await page.goto(urls[kind]);
      await idle(page);
    }
    const settings = (values) => ({
      'appSetting-electron4color': { Mode: 0, Type: 1, Player: 1, GameSpd: 0, EndAnim: 0, MasuCnt: 8, MasuCntMenu: 1, ...values },
    });

    test('a first visit offers a game of four colors', async ({ page }) => {
      await open(page);
      await expect(page).toHaveTitle('Reversi4Color');
      await expect(stones(page)).toHaveCount(16);
      await expect(page.locator('.cur_sts_msg')).toHaveText(START);
      await page.locator('.setting').click();
      await expect(page.locator('#mMode label')).toHaveText(['一人', '四人']);
      await expect(page.locator('#mPlayer label')).toHaveCount(4);
      await expect(page.locator('#mType label')).toHaveText(['弱い', '普通', 'やや強い', '強い']);
    });

    test('a game goes on after a reload, and undo works', async ({ page }) => {
      await open(page, settings({ Mode: 1 }));
      for (let count = 17; count <= 20; count++) {
        await legal(page).first().click();
        await idle(page);
        await expect(stones(page)).toHaveCount(count);
      }
      const score = await page.locator('.cur_sts_msg').textContent();
      await page.reload();
      await idle(page);
      await expect(page.locator('.cur_sts_msg')).toHaveText(score);
      for (let count = 19; count >= 16; count--) {
        await page.locator('.undo').click();
        await idle(page);
        await expect(stones(page)).toHaveCount(count);
      }
      await expect(page.locator('.undo')).toBeDisabled();
      await expect(page.locator('.cur_sts_msg')).toHaveText(START);
    });

    for (const [Type, MasuCnt, MasuCntMenu] of [[1, 8, 1], [2, 6, 0]]) {
      test(`a whole game against the CPUs of level ${Type} counts for the record`, async ({ page }) => {
        await open(page, settings({ Type, Player: 4, MasuCnt, MasuCntMenu }));
        const result = page.locator('.game_msg.result');
        for (let move = 0; move < 64 && !(await result.count()); move++) {
          await legal(page).first().click();
          await idle(page);
        }
        await expect(result).toContainText('ゲーム終了');
        await expect(result).toContainText(/あなたの(勝ち|負け)です。|引き分けです。/);
        const record = await page.evaluate(() => JSON.parse(localStorage.getItem('record-electron4color')));
        expect(Object.values(record[Type]).reduce((sum, count) => sum + count, 0)).toBe(1);
        await page.reload(); // A finished game is not continued.
        await idle(page);
        await expect(result).toHaveCount(0);
        expect(await stones(page).count()).toBeLessThanOrEqual(19);
      });
    }

    test('the settings of the old page are kept', async ({ page }) => {
      const colors = { mPlayerColor1: '#102030', mPlayerColor2: '#ffffff', mPlayerColor3: '#0000ff', mPlayerColor4: '#a0b0c0', mBackGroundColor: '#00ff00', mBorderColor: '#000000' };
      await open(page, {
        appSetting2: { mMode: '1', mType: '0', mPlayer: '1', mAssist: '1', mGameSpd: '0', mEndAnim: '0', mMasuCntMenu: '2', mMasuCnt: 10, mTheme: 'Slate', ...colors },
      });
      await expect(page.locator('.square-wrapper')).toHaveCount(100);
      await expect(page.locator('.cur_col_msg')).toContainText('プレイヤー1の番です');
      await expect(page.locator('head link[href*="/theme/Slate/"]')).toHaveCount(1);
      await expect(page.locator('.stone_black').first()).toHaveCSS('background-color', 'rgb(16, 32, 48)');
      await expect(page.locator('.stone_red').first()).toHaveCSS('background-color', 'rgb(160, 176, 192)');
    });

    test('two tabs share one game', async ({ page, context }) => {
      await open(page, settings({ Mode: 1 }));
      const other = await context.newPage();
      await open(other);
      await legal(other).first().click();
      await idle(other);
      await legal(page).first().click(); // Taken now.
      await expect(page.locator('.game_msg').first()).toHaveText(/ほかのタブ/);
      await idle(page);
      await expect(stones(page)).toHaveCount(17);
    });
  });
}
