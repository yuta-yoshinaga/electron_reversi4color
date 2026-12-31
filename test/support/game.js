// Runs the scripts of docs/js in a separate context, without a browser and without waiting.
// They are plain browser scripts that share globals, so `require` cannot load them.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');

const SCRIPT_DIR = path.join(__dirname, '../../docs/js');
// The order of docs/index.html.
const SCRIPTS = ['ReversiPoint', 'ReversiHistory', 'ReversiAnz', 'Reversi', 'ReversiSetting', 'ReversiPlay'];
const MAX_TIMERS = 3000;
const MAX_TURNS = 300;

/** Loads the scripts with the extension '.js' (source) or '.min.js' (what the page loads). */
function load(ext, seed = 1) {
  const timers = [];
  let state = seed;
  const context = vm.createContext({
    console,
    setTimeout: (callback, _delay, ...args) => timers.push(() => callback(...args)),
    // The only jQuery function that the game classes use: a deep copy of plain data.
    $: { extend: (_deep, _target, source) => JSON.parse(JSON.stringify(source)) },
    random: () => {
      state = (state * 16807) % 2147483647;
      return state / 2147483647;
    },
  });
  vm.runInContext('Math.random = random;', context);
  for (const name of SCRIPTS) {
    const file = path.join(SCRIPT_DIR, name + ext);
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: pathToFileURL(file).href });
  }
  const runTimers = () => {
    for (let count = 0; timers.length > 0; count++) {
      if (count > MAX_TIMERS) throw new Error('the timers never end');
      timers.shift()();
    }
  };
  return { context, runTimers };
}

/**
 * Plays a whole game. The person always takes the first legal square.
 * mPlayer must be 1 to 4: with 0, ReversiPlay.reset() never returns.
 * `onTurn(play, setting)` is called before every move of the person.
 */
function playGame(ext, settings, { seed = 7, onTurn = () => {} } = {}) {
  const { context, runTimers } = load(ext, seed);
  const setting = Object.assign(vm.runInContext('new ReversiSetting()', context), settings);
  if (![1, 2, 3, 4].includes(setting.mPlayer)) throw new Error('mPlayer must be 1 to 4');
  const play = vm.runInContext('new ReversiPlay()', context);
  const events = [];
  for (const name of ['viewMsgDlgFunc', 'drawSingleFunc', 'curColMsgFunc', 'curStsMsgFunc']) {
    play[name] = (...args) => events.push([name, ...args]);
  }
  play.setSetting(setting);
  play.reset();
  runTimers();

  let turns = 0;
  while (play.mReversi.getGameEndSts() === 0) {
    if (turns >= MAX_TURNS) throw new Error('the game never ends');
    onTurn(play, setting);
    const move = firstLegalMove(play, setting.mMasuCnt);
    if (move === null) throw new Error(`no legal square for color ${play.mCurColor}, but the game goes on`);
    play.reversiPlay(...move);
    runTimers();
    turns++;
  }
  return {
    turns,
    events: events.length,
    stones: [1, 2, 3, 4].map((color) => play.mReversi.getBetCnt(color)),
    hash: crypto.createHash('sha256').update(JSON.stringify(events)).digest('hex').slice(0, 16),
    messages: events.filter(([name]) => name === 'viewMsgDlgFunc').map(([, title, text]) => `${title}|${text}`),
  };
}

function firstLegalMove(play, size) {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (play.mReversi.getMasuStsEna(play.mCurColor, y, x) !== 0) return [y, x];
    }
  }
  return null;
}

module.exports = { load, playGame };
