const assert = require('node:assert/strict');
const test = require('node:test');
const { loadPage } = require('./support/page');

const forms = ['min', 'source'];
const board = (window) => Array.from(window.document.querySelectorAll('.square-wrapper .content'), (cell) => {
  if (cell.classList.contains('stone_black')) return '1';
  if (cell.classList.contains('stone_white')) return '2';
  if (cell.classList.contains('stone_blue')) return '3';
  if (cell.classList.contains('stone_red')) return '4';
  return '0';
}).join('').match(/.{8}/g).join('/');

for (const scripts of forms) {
  test(`page ${scripts}: initial board and defaults`, async () => {
    const page = await loadPage({ scripts });
    try {
      const { window } = page;
      assert.equal(window.document.querySelectorAll('.square-wrapper').length, 64);
      assert.equal(board(window), '00000000/00000000/00124300/00213400/00132400/00314200/00000000/00000000');
      const setting = JSON.parse(window.localStorage.getItem('appSetting2'));
      assert.equal(setting.mPlayer, 1);
      assert.equal(setting.mMasuCnt, 8);
    } finally { page.close(); }
  });

  test(`page ${scripts}: legal and illegal moves`, async () => {
    const setting = {
      mMode: 1, mType: 1, mPlayer: 1, mAssist: 1, mGameSpd: 1, mEndAnim: 1,
      mMasuCntMenu: 1, mMasuCnt: 8, mTheme: 'Cerulean', mPlayerColor1: '#000000',
      mPlayerColor2: '#ffffff', mPlayerColor3: '#0000ff', mPlayerColor4: '#ff0000',
      mBackGroundColor: '#00ff00', mBorderColor: '#000000',
    };
    const page = await loadPage({ scripts, storage: { appSetting2: JSON.stringify(setting) } });
    try {
      const { window } = page;
      // Find a legal square using only the visible colors and the capture rule.
      const size = 8;
      const cells = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => {
        const cell = window.document.querySelector(`.square-wrapper[data-x="${x}"][data-y="${y}"] .content`);
        return ['black', 'white', 'blue', 'red'].findIndex((color) => cell.classList.contains(`stone_${color}`));
      }));
      const legal = [];
      for (let y = 0; y < size && legal.length === 0; y++) for (let x = 0; x < size && legal.length === 0; x++) {
        if (cells[y][x] !== -1) continue;
        const captures = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => {
          if (dx === 0 && dy === 0) return false;
          let xx = x + dx, yy = y + dy, seenOpponent = false;
          while (xx >= 0 && yy >= 0 && xx < size && yy < size) {
            const color = cells[yy][xx];
            if (color === -1) return false;
            if (color === 0) return seenOpponent;
            seenOpponent = true;
            xx += dx; yy += dy;
          }
          return false;
        }));
        if (captures) legal.push([x, y]);
      }
      assert.equal(legal.length, 1, 'no legal square found');
      const [x, y] = legal[0];
      window.document.querySelector(`.square-wrapper[data-x="${x}"][data-y="${y}"]`).click();
      assert.ok(window.document.querySelector(`.square-wrapper[data-x="${x}"][data-y="${y}"] .content`).classList.contains('stone_black'));
      await new Promise((resolve) => setTimeout(resolve, 10));
      const before = board(window);
      window.document.querySelector('.square-wrapper[data-x="0"][data-y="0"]').click();
      assert.deepEqual(page.alerts, ['エラー\nそのマスには置けません。']);
      assert.equal(board(window), before);
    } finally { page.close(); }
  });

  test(`page ${scripts}: color conversion`, async () => {
    const page = await loadPage({ scripts });
    try {
      assert.deepEqual({ ...page.window.cnvHexToRgb('#abcdef') }, { r: 171, g: 205, b: 239 });
      assert.deepEqual({ ...page.window.cnvHexToRgb('#abc') }, { r: 170, g: 187, b: 204 });
      assert.equal(page.window.cnvRgbToHex(1, 16, 255), '#0110ff');
    } finally { page.close(); }
  });

  test(`page ${scripts}: resize board from settings`, async () => {
    const page = await loadPage({ scripts });
    try {
      const { window } = page;
      window.document.querySelector('#mMasuCntMenu input[value="2"]').parentElement.click();
      window.document.querySelector('#appMenuModal .btn-primary').click();
      assert.equal(window.document.querySelectorAll('.square-wrapper').length, 100);
      assert.equal(JSON.parse(window.localStorage.getItem('appSetting2')).mMasuCnt, 10);
    } finally { page.close(); }
  });
}
