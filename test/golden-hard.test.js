// The hard level takes seconds per game, so it has a file of its own:
// `node --test` runs the files at the same time.
const test = require('node:test');
const assert = require('node:assert/strict');
const { playGame } = require('./support/game.js');

for (const ext of ['.js', '.min.js']) {
  test(`${ext}: one person, hard, player 3`, () => {
    const { messages, ...actual } = playGame(ext, { mMode: 0, mType: 2, mPlayer: 3, mMasuCnt: 8 });
    assert.deepEqual(actual, { turns: 12, events: 3560, stones: [36, 4, 12, 12], hash: '07e186279ec899eb' });
    assert.equal(
      messages.at(-1),
      'ゲーム終了|プレイヤー1 = 36 プレイヤー2 = 4 プレイヤー3 = 12 プレイヤー4 = 12あなたの負けです。',
    );
  });
}
