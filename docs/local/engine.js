// Plays Reversi with four colors for the shared page of reversigo, without a server.
// The page sends the commands of docs/page-server-contract.md in reversigo to the address local:game.
(() => {
  const GAME_KEY = 'reversi-game-electron4color';
  const SETTING_KEY = 'appSetting-electron4color';
  const OLD_SETTING_KEY = 'appSetting2'; // of the page before the shared one
  const COLORS = [1, 2, 3, 4]; // black, white, blue, red
  const ONE_PERSON = 0;
  const LEVEL = { easy: 0, normal: 1, strong: 2, fair: 3 };
  // Milliseconds for each GameSpd: before each turned stone, before the CPUs, and for the whole end animation.
  const SPEEDS = [
    { stone: 0, cpu: 0, end: 1000 },
    { stone: 50, cpu: 500, end: 3000 },
    { stone: 100, cpu: 1000, end: 6000 },
  ];

  // ---- Rules. A board is a list of squares from the upper left corner, 0 for an empty one.

  function firstBoard(size) {
    const board = Array(size * size).fill(0);
    const near = size >> 2;
    const far = size - near - 2;
    const place = (y, x, [a, b, c, d]) => {
      board[y * size + x] = a;
      board[y * size + x + 1] = b;
      board[(y + 1) * size + x] = c;
      board[(y + 1) * size + x + 1] = d;
    };
    place(near, near, [1, 2, 2, 1]);
    place(near, far, [4, 3, 3, 4]);
    place(far, near, [1, 3, 3, 1]);
    place(far, far, [2, 4, 4, 2]);
    return board;
  }

  // turnedBy returns the squares that a move turns. The move is legal if there are any.
  function turnedBy(board, size, color, square) {
    const turned = [];
    if (board[square] !== 0) return turned;
    const y = Math.floor(square / size);
    const x = square % size;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const line = [];
        let i = y + dy;
        let j = x + dx;
        while (i >= 0 && i < size && j >= 0 && j < size && board[i * size + j] !== 0 && board[i * size + j] !== color) {
          line.push(i * size + j);
          i += dy;
          j += dx;
        }
        if (i >= 0 && i < size && j >= 0 && j < size && board[i * size + j] === color) turned.push(...line);
      }
    }
    return turned.sort((a, b) => a - b);
  }

  // legalMoves returns the legal moves of a color, with the number of stones that each turns.
  function legalMoves(board, size, color) {
    const moves = [];
    board.forEach((stone, square) => {
      const count = stone === 0 ? turnedBy(board, size, color, square).length : 0;
      if (count > 0) moves.push({ square, count });
    });
    return moves;
  }

  // nextColor returns the next color that can move, which may be the same one, or 0 at the end of the game.
  function nextColor(board, size, color) {
    for (let step = 0; step < COLORS.length; step++) {
      const next = ((color + step) % COLORS.length) + 1;
      if (board.some((stone, square) => stone === 0 && turnedBy(board, size, next, square).length > 0)) return next;
    }
    return 0;
  }

  function countStones(board) {
    return COLORS.map((color) => board.filter((stone) => stone === color).length);
  }

  // result names the winner, or 0 for a draw. Several colors with the most stones are a draw,
  // but a person against the CPUs who is not among them has lost.
  function result(stones, mode, player) {
    const most = Math.max(...stones);
    const leaders = COLORS.filter((color) => stones[color - 1] === most);
    if (leaders.length > 1 && (mode !== ONE_PERSON || leaders.includes(player))) return { winner: 0, text: '引き分けです。' };
    const winner = leaders[0];
    if (mode !== ONE_PERSON) return { winner, text: `プレイヤー${winner}の勝ちです。` };
    return { winner, text: winner === player ? 'あなたの勝ちです。' : 'あなたの負けです。' };
  }

  // ---- The CPU

  const pick = (list, random) => list[Math.floor(random() * list.length)];

  // squareKind returns the distance of a square on the rim or a diagonal from the nearest corner, up to 3.
  function squareKind(square, size) {
    const y = Math.floor(square / size);
    const x = square % size;
    const near = [Math.min(y, size - 1 - y), Math.min(x, size - 1 - x)];
    const far = Math.max(...near);
    if (Math.min(...near) === 0) return Math.min(far, 3);
    return near[0] === near[1] && far <= 2 ? far : -1;
  }

  // isSafeBesideCorner tells whether a move beside a corner continues a line of its own color that
  // no other color follows.
  function isSafeBesideCorner(board, size, color, square) {
    const away = (at) => (at === 1 ? 1 : at === size - 2 ? -1 : 0);
    let y = Math.floor(square / size);
    let x = square % size;
    const dy = away(y);
    const dx = away(x);
    const main = () => (dy !== 0 ? y : x);
    const last = (dy || dx) > 0 ? size - 1 : 1;
    let found = false;
    for (let left = Math.abs(last - main()); left >= 0; left--) {
      const stone = board[y * size + x];
      if (stone === color) found = true;
      else if (found && stone === 0) break;
      else if (found) return false;
      y += dy;
      x += dx;
    }
    return found;
  }

  // normalMove plays as the program of 2017 did, with the same use of random numbers.
  function normalMove(board, size, color, random) {
    const moves = legalMoves(board, size, color);
    pick(moves, random);
    const others = board.filter((stone) => stone !== 0 && stone !== color).length;
    const winning = moves.filter(({ count }) => count === others);
    if (winning.length > 0) return winning.at(-1).square;

    const most = Math.max(...moves.map(({ count }) => count));
    const best = (list) => (list.filter(({ count }) => count === most).at(-1) ?? pick(list, random)).square;
    const kindOf = ({ square }) => squareKind(square, size);
    const good = moves.filter((move) => kindOf(move) !== 1);
    if (good.length === 0) {
      const square = best(moves);
      return moves.filter((move) => isSafeBesideCorner(board, size, color, move.square)).at(-1)?.square ?? square;
    }
    const square = best(good);
    for (const kind of [0, 2, 3]) {
      const found = good.filter((move) => kindOf(move) === kind).at(-1);
      if (found) return found.square;
    }
    return square;
  }

  // The number of squares that a search tries, so that it takes equally long on every board. As the
  // CPUs can move many times in one reply while the person has no move, later moves get less.
  const TRIES = { [LEVEL.strong]: 300_000, [LEVEL.fair]: 40_000 };
  const MIN_TRIES = 5_000; // Below this the results say little, and even one round is slow on a large board.
  const triesFor = (level, move) => TRIES[level] >> Math.min(Math.floor(move / 3), 30);

  // search returns the move that wins most often when everybody plays on at random. Looking ahead as with
  // two colors would need a guess about three opponents. From reversi4colorjava.
  function search(stones, size, color, random, tries) {
    const moves = legalMoves(stones, size, color).map(({ square }) => square);
    if (tries < MIN_TRIES || moves.length < 2) return pick(moves, random) ?? -1;
    const width = size + 2; // with a frame of -1
    const at = (square) => (Math.floor(square / size) + 1) * width + (square % size) + 1;
    const steps = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];
    const start = new Int8Array(width * width).fill(-1);
    stones.forEach((stone, square) => { start[at(square)] = stone; });
    const board = new Int8Array(start.length);
    const free = new Int16Array(stones.length);
    let tried = 0;

    function put(place, own) {
      let turned = false;
      for (const step of steps) {
        let i = place + step;
        while (board[i] > 0 && board[i] !== own) i += step;
        if (board[i] !== own) continue;
        for (i -= step; i !== place; i -= step) {
          board[i] = own;
          turned = true;
        }
      }
      if (turned) board[place] = own;
      return turned;
    }

    // putAnywhere returns the index in free of the square that it used, or -1.
    function putAnywhere(left, own) {
      tried++;
      const from = Math.floor(random() * left);
      for (let i = 0; i < left; i++) {
        const index = (from + i) % left;
        tried++;
        if (put(free[index], own)) return index;
      }
      return -1;
    }

    // playOut returns 2 for a win, 1 for a shared first place, and 0 otherwise.
    function playOut(first) {
      board.set(start);
      put(first, color);
      let left = 0;
      board.forEach((stone, place) => { if (stone === 0) free[left++] = place; });
      let own = color;
      for (let passed = 0; passed < COLORS.length; ) {
        own = (own % COLORS.length) + 1;
        const used = putAnywhere(left, own);
        if (used < 0) passed++;
        else {
          passed = 0;
          free[used] = free[--left];
        }
      }
      const counts = [0, 0, 0, 0, 0];
      for (const stone of board) if (stone > 0) counts[stone]++;
      const most = Math.max(...counts);
      if (counts[color] < most) return 0;
      return counts.filter((count) => count === most).length > 1 ? 1 : 2;
    }

    const points = moves.map(() => 0);
    do {
      moves.forEach((square, i) => { points[i] += playOut(at(square)); });
    } while (tried < tries);
    return moves[points.indexOf(Math.max(...points))];
  }

  function cpuMove({ board, size, setting }, color, move, random) {
    if (setting.Type === LEVEL.easy) return pick(legalMoves(board, size, color), random).square;
    if (setting.Type === LEVEL.normal) return normalMove(board, size, color, random);
    return search(board, size, color, random, triesFor(setting.Type, move));
  }

  // ---- A game: { setting, size, board, turn, moves: [{ color, square }], undone }. turn is 0 after the end.

  function emptyGame(setting) {
    const size = setting.MasuCnt;
    return { setting, size, board: firstBoard(size), turn: 1, moves: [], undone: false };
  }

  // move plays for the color whose turn it is. It returns the turned squares, or null for an illegal move.
  function move(game, square) {
    const turned = turnedBy(game.board, game.size, game.turn, square);
    if (turned.length === 0) return null;
    for (const at of [square, ...turned]) game.board[at] = game.turn;
    game.moves.push({ color: game.turn, square });
    game.turn = nextColor(game.board, game.size, game.turn);
    return turned;
  }

  const isPersonsTurn = ({ setting, turn }) => setting.Mode !== ONE_PERSON || turn === setting.Player;

  // newGame lets the CPUs before the person open at random. They can leave the person without a move,
  // or without any stone. Then they open again.
  function newGame(setting, random) {
    for (;;) {
      const game = emptyGame(setting);
      let before = 0;
      while (!isPersonsTurn(game) && game.turn > before) {
        before = game.turn;
        move(game, pick(legalMoves(game.board, game.size, game.turn), random).square);
      }
      if (isPersonsTurn(game)) return game;
    }
  }

  // replay returns null if a move is illegal.
  function replay(setting, squares) {
    const game = emptyGame(setting);
    return squares.every((square) => game.turn !== 0 && move(game, square)) ? game : null;
  }

  // movesToKeep returns how many moves remain after an undo, or -1 if there is nothing to undo.
  function movesToKeep({ setting, moves, turn }) {
    if (turn === 0) return -1;
    if (setting.Mode !== ONE_PERSON) return moves.length - 1;
    return moves.map(({ color }) => color).lastIndexOf(setting.Player);
  }

  function undo(game) {
    const keep = movesToKeep(game);
    if (keep < 0) return game;
    const squares = game.moves.slice(0, keep).map(({ square }) => square);
    return { ...replay(game.setting, squares), undone: true };
  }

  // ---- Settings and the stored game

  const RANGES = { Mode: [0, 1], Type: [0, 3], Player: [1, 4], Assist: [0, 1], GameSpd: [0, 2], EndAnim: [0, 1], MasuCnt: [6, 20] };
  const FIELDS = Object.keys(RANGES);

  // validSetting returns the settings that the game uses, or null.
  function validSetting(values) {
    if (values === null || typeof values !== 'object') return null;
    const { EndInterVal = 500 } = values;
    const valid = FIELDS.every((name) => {
      const [min, max] = RANGES[name];
      return Number.isInteger(values[name]) && values[name] >= min && values[name] <= max;
    });
    if (!valid || values.MasuCnt % 2 !== 0 || !Number.isInteger(EndInterVal) || EndInterVal < 0) return null;
    return { ...Object.fromEntries(FIELDS.map((name) => [name, values[name]])), EndInterVal };
  }

  function parseSetting(text) {
    try {
      return validSetting(JSON.parse(text));
    } catch {
      return null;
    }
  }

  // The form of the cookie of reversi4colorjava: version, settings, undo used, and y and x of each move.
  // Only this is stored, because a game that is played again from its moves cannot be inconsistent.
  const CODE = /^2((?:\.\d{1,2}){7})\.([01])\.((?:[0-9a-z]{2}){0,400})$/;

  function encode({ setting, size, moves, undone }) {
    const squares = moves.map(({ square }) => Math.floor(square / size).toString(36) + (square % size).toString(36));
    return [2, ...FIELDS.map((name) => setting[name]), undone ? 1 : 0, squares.join('')].join('.');
  }

  function decode(code) {
    const parts = typeof code === 'string' ? CODE.exec(code) : null;
    if (!parts) return null;
    const numbers = parts[1].slice(1).split('.').map(Number);
    const setting = validSetting(Object.fromEntries(FIELDS.map((name, i) => [name, numbers[i]])));
    if (!setting) return null;
    const size = setting.MasuCnt;
    const places = (parts[3].match(/../g) ?? []).map((pair) => [...pair].map((digit) => Number.parseInt(digit, 36)));
    if (places.flat().some((at) => at >= size)) return null;
    const game = replay(setting, places.map(([y, x]) => y * size + x));
    if (!game || (game.turn !== 0 && !isPersonsTurn(game))) return null;
    return { ...game, undone: parts[2] === '1' };
  }

  function load(store) {
    try {
      return decode(JSON.parse(store.getItem(GAME_KEY)).code);
    } catch {
      return null;
    }
  }

  // ---- Replies: lists of events that the page carries out in order

  function newEvent(name, ...values) {
    const params = [0, 1, 2, 3, 4].map((i) => [`Param${i + 1}`, String(values[i] ?? '')]);
    return { Function: name, ...Object.fromEntries(params) };
  }

  const place = (square, size) => [Math.floor(square / size), square % size];
  const drawStone = (game, square) => newEvent('DrawSingle', ...place(square, game.size), game.board[square], 0, 0);

  function drawBoard(game, hints) {
    const legal = hints && game.turn !== 0 ? legalMoves(game.board, game.size, game.turn) : [];
    const counts = new Map(legal.map(({ square, count }) => [square, count]));
    const most = Math.max(...counts.values());
    return game.board.map((stone, square) => {
      const count = counts.get(square) ?? 0;
      const mark = count === 0 ? 0 : count === most ? 2 : 1;
      return newEvent('DrawSingle', ...place(square, game.size), stone, mark, count);
    });
  }

  const drawHints = (game) => (game.setting.Assist === 1 ? drawBoard(game, true) : []);
  const scoreText = (game) => countStones(game.board).map((count, i) => `プレイヤー${i + 1} = ${count}`).join(' ');

  function showStatus(game) {
    const turn = game.turn || game.moves.at(-1).color;
    const text = game.setting.Mode === ONE_PERSON ? `あなたはプレイヤー${game.setting.Player}です ` : `プレイヤー${turn}の番です `;
    return [newEvent('CurColMsg', text), newEvent('CurStsMsg', scoreText(game))];
  }

  function showLastMove({ moves, size }) {
    return newEvent('LastMove', ...(moves.length > 0 ? place(moves.at(-1).square, size) : [-1, -1]));
  }

  function showMoves(game) {
    const names = game.moves.map(({ color, square }) => {
      const [y, x] = place(square, game.size);
      return color + String.fromCharCode(97 + x) + (y + 1);
    });
    return newEvent('Moves', names.join(' '), movesToKeep(game) >= 0 ? 1 : '');
  }

  function showResult({ setting, board, undone }) {
    const against = setting.Mode === ONE_PERSON;
    const stones = countStones(board);
    const { winner, text } = result(stones, setting.Mode, setting.Player);
    const counts = against && !undone; // for the record
    const note = against && undone ? '\n待ったを使ったので、戦績には数えません。' : '';
    return [
      newEvent('GameResult', winner, counts ? setting.Player : 0, counts ? setting.Type : 0),
      newEvent('ViewMsgDlg', 'ゲーム終了', `${scoreText({ board })}\n${text}${note}`),
    ];
  }

  function redraw(game) {
    return [
      ...drawBoard(game, game.setting.Assist === 1),
      showLastMove(game),
      showMoves(game),
      ...showStatus(game),
      ...(game.turn === 0 ? showResult(game) : []),
    ];
  }

  // showMove draws the new stone, and then the turned ones one after the other.
  function showMove(game, square, turned) {
    const wait = newEvent('Wait', SPEEDS[game.setting.GameSpd].stone);
    return [
      drawStone(game, square),
      showLastMove(game),
      ...turned.flatMap((at) => [wait, drawStone(game, at)]),
      ...showStatus(game),
    ];
  }

  // sortStones lays the stones out by color: black and then blue from the start, white and then red from the end.
  function sortStones({ setting, board, size }) {
    const [black, white, blue, red] = countStones(board);
    const front = [...Array(black).fill(1), ...Array(blue).fill(3)];
    const back = [...Array(white).fill(2), ...Array(red).fill(4)];
    const wait = newEvent('Wait', Math.floor(SPEEDS[setting.GameSpd].end / board.length));
    const events = board.map((_, square) => newEvent('DrawSingle', ...place(square, size), 0, 0, 0));
    events.unshift(newEvent('CurColMsg'), newEvent('CurStsMsg'), newEvent('Wait', setting.EndInterVal));
    events.push(newEvent('LastMove', -1, -1));
    for (let i = 0; i < Math.max(front.length, back.length); i++) {
      if (i < front.length) events.push(newEvent('DrawSingle', ...place(i, size), front[i], 0, 0));
      if (i < back.length) events.push(newEvent('DrawSingle', ...place(board.length - 1 - i, size), back[i], 0, 0));
      events.push(wait);
    }
    return events;
  }

  function play(game, square, random) {
    if (game.turn === 0) return [showMoves(game)];
    const legal = drawHints(game).flatMap(({ Param4 }, at) => (Param4 === '0' ? [] : [at]));
    const turned = square === null ? null : move(game, square);
    if (!turned) return [newEvent('ViewMsgDlg', 'エラー', 'そのマスには置けません。'), showMoves(game)];
    const events = legal.map((at) => newEvent('DrawSingle', ...place(at, game.size), 0, 0, 0)); // removes the hints
    events.push(...showMove(game, square, turned));
    if (game.turn !== 0 && !isPersonsTurn(game)) events.push(newEvent('Wait', SPEEDS[game.setting.GameSpd].cpu));
    for (let count = 0; game.turn !== 0 && !isPersonsTurn(game); count++) {
      const chosen = cpuMove(game, game.turn, count, random);
      events.push(...showMove(game, chosen, move(game, chosen)));
    }
    if (game.turn !== 0) events.push(...drawHints(game));
    else {
      if (game.setting.EndAnim === 1) events.push(...sortStones(game));
      events.push(...showResult(game), ...showStatus(game));
    }
    events.push(showMoves(game));
    return events;
  }

  // ---- Commands

  const NOTHING = { Auth: '', Callbacks: { Funcs: [] } };

  function squareOf({ y, x }, size) {
    const at = [y, x].map((value) => (value === '' || value === null ? Number.NaN : Number(value)));
    return at.every((value) => Number.isInteger(value) && value >= 0 && value < size) ? at[0] * size + at[1] : null;
  }

  function canContinue(game, setting) {
    return game !== null && game.turn !== 0 && ['Mode', 'Type', 'Player', 'MasuCnt'].every((name) => game.setting[name] === setting[name]);
  }

  // run returns the game after a command and the events that show it, or the status of a refusal.
  function run(func, data, store, random) {
    if (func === 'setSetting' || func === 'resume') {
      const setting = parseSetting(data.para);
      if (!setting) return { status: 400 };
      const stored = func === 'resume' ? load(store) : null;
      const game = canContinue(stored, setting) ? { ...stored, setting } : newGame(setting, random);
      return { game, events: redraw(game) };
    }
    // Another tab may have changed the game, so every command reads it from the storage.
    let game = load(store);
    if (!game) return { status: 409 };
    if (func === 'reversiPlay') {
      const events = play(game, squareOf(data, game.size), random);
      return { game, events };
    }
    if (func === 'reset') game = newGame(game.setting, random);
    if (func === 'undo') game = undo(game);
    return { game, events: redraw(game) };
  }

  // answer returns what a server would: the status and the body of the reply.
  function answer(data, store, random = Math.random) {
    try {
      if (!['setSetting', 'resume', 'reset', 'redraw', 'undo', 'reversiPlay'].includes(data?.func)) return { status: 200, body: NOTHING };
      const { status, game, events } = run(data.func, data, store, random);
      if (status) return { status, body: NOTHING };
      store.setItem(GAME_KEY, JSON.stringify({ code: encode(game) }));
      return { status: 200, body: { Auth: '[SUCCESS]', Callbacks: { Funcs: events } } };
    } catch {
      return { status: 500, body: 'error' };
    }
  }

  // install makes jQuery pass requests for local: addresses to answer.
  function install(jquery, store) {
    jquery.ajaxTransport('+json', (options, original) => {
      if (typeof options.url !== 'string' || !options.url.startsWith('local:')) return undefined;
      let aborted = false;
      return {
        send(_headers, complete) {
          setTimeout(() => {
            if (aborted) return;
            const { status, body } = answer(original.data, store);
            const headers = 'Content-Type: application/json; charset=utf-8\r\n';
            complete(status, status === 200 ? 'success' : 'error', { text: JSON.stringify(body) }, headers);
          }, 0);
        },
        abort() {
          aborted = true;
        },
      };
    });
  }

  // migrate takes over the settings of the page before the shared one. It leaves them where they are.
  function migrate(store) {
    try {
      if (store.getItem(SETTING_KEY) !== null) return;
      const old = JSON.parse(store.getItem(OLD_SETTING_KEY));
      if (old === null || typeof old !== 'object' || Array.isArray(old)) return;
      const numbers = [...FIELDS, 'MasuCntMenu'];
      const texts = ['Theme', ...COLORS.map((color) => `PlayerColor${color}`), 'BackGroundColor', 'BorderColor'];
      const setting = {};
      for (const name of [...numbers, ...texts]) {
        const value = old[`m${name}`];
        if (value !== undefined) setting[name] = numbers.includes(name) ? Number(value) : value;
      }
      store.setItem(SETTING_KEY, JSON.stringify(setting));
    } catch {
      // The page starts with its defaults.
    }
  }

  globalThis.ReversiLocal = { answer, install, migrate, result, search };
  // Without jQuery this is a test. The page reports a storage that it may not use by itself.
  if (globalThis.jQuery) {
    migrate(globalThis.localStorage);
    install(globalThis.jQuery, globalThis.localStorage);
  }
})();
