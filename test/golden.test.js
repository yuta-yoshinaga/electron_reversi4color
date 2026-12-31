'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { load, playGame } = require('./support/game.js');

// Whole games with a fixed random sequence. The values were recorded from the code of
// 2017 and must not change unless the behavior is meant to change.
const GAMES = [
  {
    name: 'one person, easy, player 1',
    settings: { mMode: 0, mType: 0, mPlayer: 1, mMasuCnt: 8 },
    want: { turns: 13, events: 3634, stones: [24, 8, 19, 13], hash: '6d1216d6c77cc909' },
    result: 'あなたの勝ちです。',
  },
  {
    name: 'one person, normal, player 2',
    settings: { mMode: 0, mType: 1, mPlayer: 2, mMasuCnt: 8 },
    want: { turns: 11, events: 3577, stones: [8, 4, 36, 16], hash: '96018db5418ea5db' },
    result: 'あなたの負けです。',
  },
  {
    name: 'one person, normal, player 4, 10x10',
    settings: { mMode: 0, mType: 1, mPlayer: 4, mMasuCnt: 10 },
    want: { turns: 21, events: 9089, stones: [32, 16, 28, 24], hash: '26ab0f0a76400c2c' },
    result: 'あなたの負けです。',
  },
  {
    name: 'four people',
    settings: { mMode: 1, mType: 0, mPlayer: 1, mMasuCnt: 8 },
    want: { turns: 48, events: 6955, stones: [9, 8, 18, 29], hash: '6b40a9280472879e' },
    result: 'プレイヤー4の勝ちです。',
  },
];

// Written from the rules, not from the code: a stone may go on an empty square when a line
// of stones of other colors, of any mix, ends with a stone of the same color.
function isLegal(board, color, y, x) {
  if (board[y][x] !== 0) return false;
  for (const dy of [-1, 0, 1]) {
    for (const dx of [-1, 0, 1]) {
      if (dy === 0 && dx === 0) continue;
      let i = y + dy;
      let j = x + dx;
      let between = 0;
      while (board[i]?.[j] && board[i][j] !== color) {
        i += dy;
        j += dx;
        between++;
      }
      if (between > 0 && board[i]?.[j] === color) return true;
    }
  }
  return false;
}

function assertLegalSquares(play, setting) {
  const size = setting.mMasuCnt;
  const cells = [...Array(size).keys()];
  const board = cells.map((y) => cells.map((x) => play.mReversi.getMasuSts(y, x)));
  for (const color of [1, 2, 3, 4]) {
    const actual = cells.map((y) => cells.map((x) => play.mReversi.getMasuStsEna(color, y, x) !== 0));
    const expected = cells.map((y) => cells.map((x) => isLegal(board, color, y, x)));
    assert.deepEqual(actual, expected, `legal squares of color ${color}`);
  }
}

// '.js' is the source; '.min.js' is what docs/index.html loads. Both must play the same game.
for (const ext of ['.js', '.min.js']) {
  test(`${ext}: the first board`, () => {
    const { context } = load(ext);
    const rows = vm.runInContext(
      `(() => {
        const r = new Reversi(8, 16);
        r.setMasuCnt(8);
        r.reset();
        return Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => r.getMasuSts(y, x)).join('')).join('/');
      })()`,
      context,
    );
    assert.equal(rows, '00000000/00000000/00124300/00213400/00132400/00314200/00000000/00000000');
  });

  for (const { name, settings, want, result } of GAMES) {
    test(`${ext}: ${name}`, () => {
      const { messages, ...actual } = playGame(ext, settings, { onTurn: assertLegalSquares });
      assert.deepEqual(actual, want);
      const [p1, p2, p3, p4] = want.stones;
      assert.equal(
        messages.at(-1),
        `ゲーム終了|プレイヤー1 = ${p1} プレイヤー2 = ${p2} プレイヤー3 = ${p3} プレイヤー4 = ${p4}${result}`,
      );
    });
  }
}

test('the source and the minified file have the same default settings', () => {
  const defaults = (ext) => vm.runInContext('JSON.stringify(new ReversiSetting())', load(ext).context);
  assert.equal(defaults('.min.js'), defaults('.js'));
});
