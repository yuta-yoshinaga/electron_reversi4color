const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { load, playGame } = require('./support/game.js');

// The message at the end of a game with these stone counts. `mode` is 0 (one person) or 1 (four people).
function resultOf(ext, mode, color, stones) {
  const { context, runTimers } = load(ext);
  const play = vm.runInContext('new ReversiPlay()', context);
  const setting = Object.assign(vm.runInContext('new ReversiSetting()', context), { mMode: mode, mEndAnim: 0 });
  const messages = [];
  play.viewMsgDlgFunc = (title, text) => messages.push(`${title}|${text}`);
  play.setSetting(setting);
  play.mCurColor = color;
  play.mReversi.getBetCnt = (asked) => stones[asked - 1];
  play.reversiPlayEnd();
  runTimers();
  assert.equal(messages.length, 1);
  const counts = stones.map((count, i) => `プレイヤー${i + 1} = ${count}`).join(' ');
  assert.ok(messages[0].startsWith(`ゲーム終了|${counts}`), messages[0]);
  return messages[0].slice(`ゲーム終了|${counts}`.length);
}

const WON = 'あなたの勝ちです。';
const LOST = 'あなたの負けです。';
const DRAW = '引き分けです。';

const ONE_PERSON = [
  { stones: [20, 16, 14, 14], color: 1, want: WON },
  { stones: [14, 14, 16, 20], color: 4, want: WON },
  { stones: [20, 16, 14, 14], color: 2, want: LOST },
  { stones: [6, 20, 18, 20], color: 4, want: DRAW },
  { stones: [6, 20, 18, 20], color: 2, want: DRAW },
  { stones: [20, 20, 20, 4], color: 3, want: DRAW },
  { stones: [16, 16, 16, 16], color: 1, want: DRAW },
  // The others share the most stones, so the person has lost.
  { stones: [6, 20, 18, 20], color: 1, want: LOST },
  { stones: [6, 20, 18, 20], color: 3, want: LOST },
];

const FOUR_PEOPLE = [
  { stones: [20, 16, 14, 14], want: 'プレイヤー1の勝ちです。' },
  { stones: [16, 20, 14, 14], want: 'プレイヤー2の勝ちです。' },
  { stones: [16, 14, 20, 14], want: 'プレイヤー3の勝ちです。' },
  { stones: [16, 14, 14, 20], want: 'プレイヤー4の勝ちです。' },
  { stones: [20, 20, 12, 12], want: DRAW },
  { stones: [6, 20, 18, 20], want: DRAW },
  { stones: [12, 12, 20, 20], want: DRAW },
  { stones: [4, 20, 20, 20], want: DRAW },
  { stones: [16, 16, 16, 16], want: DRAW },
];

for (const ext of ['.js', '.min.js']) {
  for (const { stones, color, want } of ONE_PERSON) {
    test(`${ext}: one person as player ${color} with ${stones}: ${want}`, () => {
      assert.equal(resultOf(ext, 0, color, stones), want);
    });
  }

  for (const { stones, want } of FOUR_PEOPLE) {
    test(`${ext}: four people with ${stones}: ${want}`, () => {
      assert.equal(resultOf(ext, 1, 1, stones), want);
    });
  }

  // With this seed the first moves of the three CPUs take every stone of player 4.
  for (const settings of [
    { mMode: 0, mType: 0, mPlayer: 4 },
    { mMode: 0, mType: 1, mPlayer: 4 },
  ]) {
    test(`${ext}: an opening that wipes out the person is drawn again, level ${settings.mType}`, () => {
      const { turns, messages } = playGame(ext, settings, { seed: 285085 });
      assert.ok(turns > 0);
      assert.ok(messages.at(-1).startsWith('ゲーム終了|'));
    });
  }

  test(`${ext}: the opening is drawn again with settings from the page, which are strings`, () => {
    const { context } = load(ext, 285085);
    const play = vm.runInContext('new ReversiPlay()', context);
    const setting = Object.assign(vm.runInContext('new ReversiSetting()', context), {
      mMode: '0',
      mType: '1',
      mPlayer: '4',
    });
    play.setSetting(setting);
    play.reset();
    assert.equal(play.mReversi.getColorEna(4), 0);
    assert.equal(play.mReversi.getBetCnt(1) + play.mReversi.getBetCnt(2) + play.mReversi.getBetCnt(3) + play.mReversi.getBetCnt(4), 19);
  });
}
