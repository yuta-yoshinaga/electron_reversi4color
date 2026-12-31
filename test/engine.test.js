// Plays with docs/local/engine.js as the page does: through commands, their replies and the storage.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const FILE = path.join(__dirname, '../docs/local/engine.js');
const KEY = 'reversi-game-electron4color';
const SETTING = { Mode: 0, Type: 1, Player: 1, Assist: 1, GameSpd: 0, EndAnim: 0, MasuCnt: 8 };

function loadEngine() {
  const context = vm.createContext({ setTimeout });
  vm.runInContext(fs.readFileSync(FILE, 'utf8'), context, { filename: FILE });
  return context.ReversiLocal;
}
const engine = loadEngine();

// The same sequence as test/support/game.js.
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function memory(values = {}) {
  const map = new Map(Object.entries(values));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

/** Keeps what the page would show after each reply. */
class Player {
  constructor(setting = {}, { seed = 7, store = memory() } = {}) {
    this.setting = { ...SETTING, ...setting };
    this.random = seeded(seed);
    this.store = store;
    this.squares = [];
  }
  send(func, fields = {}) {
    // Objects of another vm context have other prototypes, which deepEqual would refuse.
    const reply = JSON.parse(JSON.stringify(engine.answer({ func, ...fields }, this.store, this.random)));
    this.status = reply.status;
    this.events = reply.status === 200 ? reply.body.Callbacks.Funcs : [];
    for (const { Function: name, ...params } of this.events) {
      for (const value of Object.values(params)) assert.equal(typeof value, 'string');
      assert.deepEqual(Object.keys(params), ['Param1', 'Param2', 'Param3', 'Param4', 'Param5']);
      const [y, x, stone, mark, count] = Object.values(params).map(Number);
      if (name === 'DrawSingle') {
        this.squares[y] ??= [];
        this.squares[y][x] = { stone, mark, count };
      } else if (name === 'Moves') {
        this.moves = params.Param1 === '' ? [] : params.Param1.split(' ');
        this.canUndo = params.Param2 === '1';
      } else if (name === 'LastMove') this.last = [y, x];
      else if (name === 'CurStsMsg') this.score = params.Param1;
      else if (name === 'CurColMsg') this.turn = params.Param1;
    }
    this.result = this.events.find((event) => event.Function === 'GameResult');
    this.messages = this.events.filter((event) => event.Function === 'ViewMsgDlg').map((event) => [event.Param1, event.Param2]);
    return this;
  }
  start(func = 'setSetting') {
    this.squares = [];
    return this.send(func, { para: JSON.stringify(this.setting) });
  }
  play(y, x) {
    return this.send('reversiPlay', { y, x });
  }
  board() {
    return this.squares.map((row) => row.map((square) => square.stone));
  }
  marked() {
    return this.squares.flatMap((row, y) => row.flatMap((square, x) => (square.mark ? [[y, x]] : [])));
  }
  counts() {
    return [1, 2, 3, 4].map((color) => this.board().flat().filter((stone) => stone === color).length);
  }
  finish(check = () => {}) {
    let turns = 0;
    while (!this.result) {
      assert.ok(turns < 400, 'the game never ends');
      check();
      assert.ok(this.marked().length > 0, 'the person has a move');
      this.play(...this.marked()[0]);
      turns++;
    }
    return turns;
  }
}

// Written from the rules, not from the code. Returns how many stones a move turns.
function turns(board, color, y, x) {
  if (board[y][x] !== 0) return 0;
  let total = 0;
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
      if (board[i]?.[j] === color) total += between;
    }
  }
  return total;
}

// Replays the list of moves by the rules: the turns pass over players without a move.
function replay(moves, size) {
  const board = Array.from({ length: size }, () => Array(size).fill(0));
  const first = size >> 2;
  const last = size - first - 2;
  const place = (y, x, rows) => {
    for (const dy of [0, 1]) for (const dx of [0, 1]) board[y + dy][x + dx] = rows[dy][dx];
  };
  place(first, first, [[1, 2], [2, 1]]);
  place(first, last, [[4, 3], [3, 4]]);
  place(last, first, [[1, 3], [3, 1]]);
  place(last, last, [[2, 4], [4, 2]]);
  const able = (color) => board.some((row, y) => row.some((_, x) => turns(board, color, y, x) > 0));
  const next = (color) => [1, 2, 3, 4].map((step) => ((color + step - 1) % 4) + 1).find(able) ?? 0;
  let turn = 1;
  for (const move of moves) {
    const color = Number(move[0]);
    const x = move.charCodeAt(1) - 97;
    const y = Number(move.slice(2)) - 1;
    assert.equal(color, turn, `turn at ${move}`);
    assert.ok(turns(board, color, y, x) > 0, `legal move ${move}`);
    for (const dy of [-1, 0, 1]) {
      for (const dx of [-1, 0, 1]) {
        const line = [];
        let i = y + dy;
        let j = x + dx;
        while ((dy || dx) && board[i]?.[j] && board[i][j] !== color) {
          line.push([i, j]);
          i += dy;
          j += dx;
        }
        if (line.length && board[i]?.[j] === color) for (const [a, b] of line) board[a][b] = color;
      }
    }
    board[y][x] = color;
    turn = next(color);
  }
  return { board, turn };
}

// Recorded from the code of 2017 with the same random sequence.
for (const { setting, turns: wantTurns, stones } of [
  { setting: { Type: 0, Player: 1 }, turns: 13, stones: [24, 8, 19, 13] },
  { setting: { Type: 1, Player: 2 }, turns: 11, stones: [8, 4, 36, 16] },
  { setting: { Type: 1, Player: 4, MasuCnt: 10 }, turns: 21, stones: [32, 16, 28, 24] },
  { setting: { Mode: 1, Type: 0 }, turns: 48, stones: [9, 8, 18, 29] },
]) {
  test(`the recorded game with ${JSON.stringify(setting)}`, () => {
    const player = new Player(setting).start();
    assert.equal(player.finish(), wantTurns);
    assert.deepEqual(player.counts(), stones);
  });
}

for (const setting of [
  ...[1, 2, 3, 4].map((Player) => ({ Player })),
  { Mode: 1 },
  { Type: 0, Player: 3, MasuCnt: 6 },
  { Type: 3, Player: 4, MasuCnt: 6 },
  { Type: 2, Player: 2, MasuCnt: 6 },
  { Player: 4, MasuCnt: 16 },
  { Mode: 1, MasuCnt: 14 },
]) {
  test(`every reply follows the rules with ${JSON.stringify(setting)}`, () => {
    const player = new Player(setting, { seed: 11 }).start();
    const size = player.setting.MasuCnt;
    const check = () => {
      const { board, turn } = replay(player.moves, size);
      assert.deepEqual(player.board(), board);
      if (player.setting.Mode === 0) assert.equal(turn, player.setting.Player);
      assert.equal(player.turn.trim(), player.setting.Mode === 0 ? `あなたはプレイヤー${turn}です` : `プレイヤー${turn}の番です`);
      assert.equal(player.score, player.counts().map((count, i) => `プレイヤー${i + 1} = ${count}`).join(' '));
      const expected = board.map((row, y) => row.map((_, x) => turns(board, turn, y, x)));
      const most = Math.max(...expected.flat());
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const { mark, count } = player.squares[y][x];
          assert.equal(count, expected[y][x], `count at ${y},${x}`);
          if (expected[y][x] === 0) assert.equal(mark, 0);
          else assert.equal(mark, expected[y][x] === most ? 2 : 1, `mark at ${y},${x}`);
        }
      }
      if (player.moves.length > 0) {
        const move = player.moves.at(-1);
        assert.deepEqual(player.last, [Number(move.slice(2)) - 1, move.charCodeAt(1) - 97]);
      } else assert.deepEqual(player.last, [-1, -1]);
    };
    player.finish(check);
    const { board, turn } = replay(player.moves, size);
    assert.equal(turn, 0, 'nobody can move at the end');
    assert.deepEqual(player.board(), board);
    assert.equal(player.canUndo, false);
  });
}

const DRAW = '引き分けです。';
for (const { mode = 0, player = 1, stones, winner, text } of [
  { stones: [20, 16, 14, 14], winner: 1, text: 'あなたの勝ちです。' },
  { stones: [20, 16, 14, 14], player: 2, winner: 1, text: 'あなたの負けです。' },
  { stones: [14, 14, 16, 20], player: 4, winner: 4, text: 'あなたの勝ちです。' },
  { stones: [6, 20, 18, 20], player: 4, winner: 0, text: DRAW },
  { stones: [6, 20, 18, 20], player: 2, winner: 0, text: DRAW },
  { stones: [20, 20, 12, 12], player: 1, winner: 0, text: DRAW },
  { stones: [16, 16, 16, 16], player: 3, winner: 0, text: DRAW },
  // The others share the most stones, so the person has lost.
  { stones: [6, 20, 18, 20], player: 1, winner: 2, text: 'あなたの負けです。' },
  { stones: [20, 20, 12, 12], player: 3, winner: 1, text: 'あなたの負けです。' },
  { mode: 1, stones: [16, 14, 14, 20], winner: 4, text: 'プレイヤー4の勝ちです。' },
  { mode: 1, stones: [14, 20, 16, 14], winner: 2, text: 'プレイヤー2の勝ちです。' },
  { mode: 1, stones: [12, 12, 20, 20], winner: 0, text: DRAW },
  { mode: 1, stones: [4, 20, 20, 20], winner: 0, text: DRAW },
]) {
  test(`mode ${mode}, player ${player}, ${stones}: ${text}`, () => {
    assert.deepEqual({ ...engine.result(stones, mode, player) }, { winner, text });
  });
}

test('the end of a game reports the result once, with the score', () => {
  const player = new Player({ Player: 2 }).start();
  player.finish();
  const { winner, text } = engine.result(player.counts(), 0, 2);
  assert.deepEqual([player.result.Param1, player.result.Param2, player.result.Param3], [String(winner), '2', '1']);
  assert.deepEqual(player.messages, [['ゲーム終了', `${player.score}\n${text}`]]);
  assert.equal(player.events.filter((event) => event.Function === 'GameResult').length, 1);

  const four = new Player({ Mode: 1 }).start();
  four.finish();
  assert.deepEqual([four.result.Param2, four.result.Param3], ['0', '0']);
});

test('the end animation sorts the stones and keeps their numbers', () => {
  const plain = new Player().start();
  plain.finish();
  const animated = new Player({ EndAnim: 1, EndInterVal: 500 }).start();
  animated.finish();
  assert.deepEqual(animated.counts(), plain.counts());
  assert.notDeepEqual(animated.board(), plain.board());
  assert.deepEqual(animated.last, [-1, -1]);
  assert.ok(animated.events.some((event) => event.Function === 'Wait' && event.Param1 === '500'));
  assert.deepEqual(animated.messages, plain.messages);
});

test('a reply shows the moves one after the other', () => {
  const player = new Player({ GameSpd: 1 }).start();
  for (let turn = 0; turn < 5; turn++) {
    const before = replay(player.moves, 8).board;
    const known = player.moves.length;
    const hinted = player.marked();
    player.play(...hinted[0]);
    const played = player.moves.slice(known);
    const last = player.events.filter((event) => event.Function === 'LastMove').map((event) => String.fromCharCode(97 + Number(event.Param2)) + (Number(event.Param1) + 1));
    assert.deepEqual(last, played.map((move) => move.slice(1)));

    // Draw the reply again. Before each new move, the board has to show all moves before it, and no hints.
    const shown = before.map((row) => [...row]);
    const marks = new Set(hinted.map(String));
    let moves = 0;
    let turned = 0;
    const waits = [];
    for (const { Function: name, Param1, Param2, Param3, Param4 } of player.events) {
      if (name === 'Wait') waits.push(Param1);
      if (name === 'LastMove') {
        moves++;
        assert.equal(marks.size, 0, 'the hints are gone');
      }
      if (name !== 'DrawSingle') continue;
      const stone = Number(Param3);
      if (stone !== 0 && shown[Param1][Param2] === 0) assert.deepEqual(shown, replay(player.moves.slice(0, known + moves), 8).board);
      else if (stone !== shown[Param1][Param2]) turned++;
      shown[Param1][Param2] = stone;
      if (Param4 === '0') marks.delete(`${Param1},${Param2}`);
    }
    assert.deepEqual(waits.filter((wait) => wait === '500').length, 1, 'one pause before the CPUs');
    assert.equal(waits.filter((wait) => wait === '50').length, turned, 'a short one before each turned stone');
  }
});

test('stronger CPUs think longer, and less when they move often in one reply', () => {
  const used = (setting) => {
    const player = new Player(setting).start();
    let calls = 0;
    const { random } = player;
    player.random = () => {
      calls++;
      return random();
    };
    player.play(...player.marked()[0]);
    return calls;
  };
  const [easy, normal, strong, fair] = [0, 1, 2, 3].map((Type) => used({ Type }));
  assert.equal(easy, 3);
  assert.ok(normal <= 6);
  assert.ok(fair > 1000 && strong > 4 * fair, `${fair}, ${strong}`);
});

test('an illegal move changes nothing', () => {
  const player = new Player().start();
  const board = player.board();
  for (const [y, x] of [[0, 0], [2, 2], [-1, 3], [8, 8], ['a', 1], [undefined, undefined], [2.5, 4]]) {
    player.play(y, x);
    assert.equal(player.status, 200);
    assert.deepEqual(player.messages, [['エラー', 'そのマスには置けません。']]);
    assert.deepEqual(player.board(), board);
    assert.deepEqual(player.moves, []);
  }
});

test('the opening always leaves the person a move', () => {
  for (const MasuCnt of [6, 8, 10, 12, 14, 16]) {
    const player = new Player({ Player: 4, MasuCnt }, { seed: 285085 });
    for (let i = 0; i < 60; i++) {
      player.start();
      assert.ok(player.marked().length > 0);
      assert.ok(player.moves.length <= 3);
    }
  }
});

test('hints off marks no square', () => {
  const player = new Player({ Assist: 0 }).start();
  assert.deepEqual(player.marked(), []);
  player.play(...new Player().start().marked()[0]);
  assert.ok(player.moves.length > 1);
  assert.deepEqual(player.marked(), []);
});

for (const setting of [{ Player: 3 }, { Mode: 1 }]) {
  test(`undo goes back to the turn before with ${JSON.stringify(setting)}`, () => {
    const player = new Player(setting).start();
    assert.equal(player.canUndo, false);
    const before = [];
    for (let i = 0; i < 6; i++) {
      before.push({ board: player.board(), moves: player.moves });
      player.play(...player.marked()[0]);
      assert.equal(player.canUndo, true);
    }
    while (before.length > 0) {
      player.send('undo');
      assert.deepEqual({ board: player.board(), moves: player.moves }, before.pop());
      assert.ok(player.marked().length > 0);
    }
    assert.equal(player.canUndo, false);
    player.send('undo'); // nothing left
    assert.equal(player.status, 200);
  });
}

test('a game with undo does not count for the record', () => {
  const player = new Player().start();
  player.play(...player.marked()[0]);
  player.send('undo');
  player.finish();
  assert.deepEqual([player.result.Param2, player.result.Param3], ['0', '0']);
  assert.match(player.messages[0][1], /待ったを使ったので、戦績には数えません。$/);
  player.send('reset');
  assert.equal(player.result, undefined);
  player.finish();
  assert.deepEqual([player.result.Param2, player.result.Param3], ['1', '1'], 'the next game counts again');
});

test('a stored game goes on after a restart', () => {
  const store = memory();
  const player = new Player({ Player: 4 }, { store }).start();
  for (let i = 0; i < 4; i++) player.play(...player.marked()[0]);
  player.send('undo');
  const again = new Player({ Player: 4 }, { store }).start('resume');
  assert.deepEqual(again.squares, player.squares);
  assert.deepEqual(again.moves, player.moves);
  again.finish();
  assert.deepEqual([again.result.Param2, again.result.Param3], ['0', '0'], 'the undo is remembered');
});

test('resume takes over the hints, the speed and the animation', () => {
  const store = memory();
  const player = new Player({}, { store }).start();
  player.play(...player.marked()[0]);
  const again = new Player({ Assist: 0, GameSpd: 2, EndAnim: 1 }, { store }).start('resume');
  assert.deepEqual(again.moves, player.moves);
  assert.deepEqual(again.marked(), []);
  const legal = player.marked()[0];
  again.play(...legal);
  assert.ok(again.events.some((event) => event.Function === 'Wait' && event.Param1 === '1000'), 'the slow speed');
});

for (const other of [{ Mode: 1 }, { Type: 0 }, { Player: 2 }, { MasuCnt: 10 }]) {
  test(`resume with ${JSON.stringify(other)} starts another game`, () => {
    const store = memory();
    const player = new Player({}, { store }).start();
    player.play(...player.marked()[0]);
    const again = new Player(other, { store }).start('resume');
    assert.equal(again.status, 200);
    assert.ok(again.moves.length <= 3 && again.moves.length < player.moves.length);
    assert.equal(again.squares.length, again.setting.MasuCnt);
  });
}

test('a finished game can be drawn again, but not continued', () => {
  const store = memory();
  const player = new Player({}, { store }).start();
  player.finish();
  const other = new Player({}, { store }).send('redraw');
  assert.deepEqual(other.board(), player.board());
  assert.deepEqual(other.messages, player.messages);
  assert.deepEqual(other.marked(), []);
  other.play(0, 0);
  assert.equal(other.status, 200);
  assert.deepEqual(other.board(), player.board());
  const next = new Player({}, { store }).start('resume');
  assert.deepEqual(next.moves, []);
  assert.equal(next.result, undefined);
});

test('commands without a game answer 409, and unknown ones nothing', () => {
  for (const func of ['reset', 'redraw', 'undo', 'reversiPlay']) assert.equal(new Player().send(func, { y: 0, x: 0 }).status, 409);
  const player = new Player().send('constructor');
  assert.equal(player.status, 200);
  assert.deepEqual(player.events, []);
});

test('damaged stored games are refused', () => {
  const store = memory();
  const player = new Player({ Player: 2 }, { store }).start();
  player.play(...player.marked()[0]);
  const { code } = JSON.parse(store.getItem(KEY));
  assert.equal(typeof code, 'string');
  const fields = code.split('.');
  const change = (index, value) => fields.map((field, i) => (i === index ? value : field)).join('.');
  const moves = fields.at(-1);
  const end = fields.length - 1;
  const bad = [
    '',
    'x',
    code.slice(0, -1),
    change(0, '99'),
    change(1, '2'),
    change(2, '4'),
    change(3, '0'),
    change(3, '5'),
    change(3, '3'), // It is not the turn of player 3.
    change(7, '5'),
    change(7, '7'),
    change(7, '999999999'),
    change(end, moves + moves.slice(-2)), // taken
    change(end, `00${moves.slice(2)}`), // illegal
    change(end, moves.slice(0, -2)), // It is the turn of a CPU.
    `${code}${'0'.repeat(5000)}`,
  ].map((value) => JSON.stringify({ code: value }));
  for (const text of [...bad, '{', 'null', '[]', '3', '{"code":5}', '{}']) {
    const damaged = memory({ [KEY]: text });
    assert.equal(new Player({}, { store: damaged }).send('redraw').status, 409, text.slice(0, 80));
    assert.equal(new Player({}, { store: damaged }).start('resume').status, 200);
  }
  assert.equal(new Player({}, { store: memory({ [KEY]: JSON.stringify({ code }) }) }).send('redraw').status, 200);
});

test('settings that are not valid are refused, and the game stays', () => {
  const store = memory();
  const player = new Player({}, { store }).start();
  player.play(...player.marked()[0]);
  const saved = store.getItem(KEY);
  for (const bad of [
    { Mode: 2 }, { Type: 4 }, { Type: -1 }, { Player: 0 }, { Player: 5 }, { Assist: 2 }, { GameSpd: 3 }, { EndAnim: 2 },
    { MasuCnt: 5 }, { MasuCnt: 7 }, { MasuCnt: 22 }, { MasuCnt: 8.5 }, { Player: '1' }, { Mode: null }, { EndInterVal: -1 },
  ]) {
    for (const func of ['setSetting', 'resume']) assert.equal(new Player(bad, { store }).start(func).status, 400, JSON.stringify(bad));
  }
  for (const para of [undefined, '', '{', 'null', '[]', '1']) assert.equal(new Player({}, { store }).send('setSetting', { para }).status, 400);
  assert.equal(store.getItem(KEY), saved);
});

test('a storage that fails answers 500', () => {
  const store = memory();
  store.setItem = () => { throw new Error('full'); };
  assert.equal(new Player({}, { store }).start().status, 500);
});

test('the search beats players who move at random', () => {
  const size = 6;
  const wins = (tries) => {
    let won = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const random = seeded(seed * 7919);
      const moves = [];
      let state = replay(moves, size);
      while (state.turn !== 0) {
        const legal = state.board.flatMap((row, y) => row.flatMap((_, x) => (turns(state.board, state.turn, y, x) > 0 ? [y * size + x] : [])));
        const square = state.turn === 2 ? engine.search(state.board.flat(), size, 2, random, tries) : legal[Math.floor(random() * legal.length)];
        assert.ok(legal.includes(square), 'the search returns a legal square');
        moves.push(`${state.turn}${String.fromCharCode(97 + (square % size))}${Math.floor(square / size) + 1}`);
        state = replay(moves, size);
      }
      const counts = [1, 2, 3, 4].map((color) => state.board.flat().filter((stone) => stone === color).length);
      if (engine.result(counts, 0, 2).winner === 2) won++;
    }
    return won;
  };
  // A player who moves at random wins about 6 of 24.
  assert.ok(wins(40_000) >= 16, 'the search beats players who move at random');
});

test('the settings of the old page are taken over once', () => {
  const old = {
    mMode: '0', mType: '1', mPlayer: '4', mAssist: '0', mGameSpd: '2', mEndAnim: '0', mMasuCntMenu: '2', mMasuCnt: 10,
    mPlayCpuInterVal: 1000, mPlayDrawInterVal: 100, mEndDrawInterVal: 100, mEndInterVal: 500, mTheme: 'Slate',
    mPlayerColor1: '#111111', mPlayerColor2: '#222222', mPlayerColor3: '#333333', mPlayerColor4: '#444444',
    mBackGroundColor: '#555555', mBorderColor: '#666666',
  };
  const key = 'appSetting-electron4color';
  const store = memory({ appSetting2: JSON.stringify(old) });
  engine.migrate(store);
  assert.deepEqual(JSON.parse(store.getItem(key)), {
    Mode: 0, Type: 1, Player: 4, Assist: 0, GameSpd: 2, EndAnim: 0, MasuCntMenu: 2, MasuCnt: 10, Theme: 'Slate',
    PlayerColor1: '#111111', PlayerColor2: '#222222', PlayerColor3: '#333333', PlayerColor4: '#444444',
    BackGroundColor: '#555555', BorderColor: '#666666',
  });
  assert.equal(store.getItem('appSetting2'), JSON.stringify(old), 'the old value stays');
  store.setItem(key, '{"Mode":1}');
  engine.migrate(store);
  assert.equal(store.getItem(key), '{"Mode":1}');
  for (const text of ['{', 'null', '5', '[]']) {
    const damaged = memory({ appSetting2: text });
    engine.migrate(damaged);
    assert.equal(damaged.getItem(key), null);
  }
  const empty = memory();
  engine.migrate(empty);
  assert.equal(empty.getItem(key), null);
});

test('install answers only the local address, later', async () => {
  let transport;
  const store = memory();
  engine.install({ ajaxTransport: (type, make) => { assert.equal(type, '+json'); transport = make; } }, store);
  const data = { func: 'setSetting', para: JSON.stringify(SETTING) };
  assert.equal(transport({ url: 'https://example.invalid/' }, { data }), undefined);
  const send = (fields, abort) => new Promise((resolve) => {
    const request = transport({ url: 'local:game' }, { data: fields });
    let now = true;
    request.send({}, (status, statusText, responses) => { assert.equal(now, false); resolve({ status, statusText, responses }); });
    now = false;
    if (abort) { request.abort(); setTimeout(() => resolve('aborted'), 20); }
  });
  const reply = await send(data);
  assert.deepEqual([reply.status, reply.statusText], [200, 'success']);
  assert.equal(JSON.parse(reply.responses.text).Auth, '[SUCCESS]');
  assert.ok(store.getItem(KEY));
  assert.deepEqual([(await send({ func: 'setSetting', para: '{' })).status], [400]);
  assert.equal(await send(data, true), 'aborted');
});
