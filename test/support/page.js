const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { JSDOM, VirtualConsole, requestInterceptor } = require('jsdom');

const PAGE = path.resolve(__dirname, '../../docs/index.html');
const SOURCE_NAMES = ['ReversiPoint', 'ReversiHistory', 'ReversiAnz', 'Reversi', 'ReversiSetting', 'ReversiPlay', 'func'];

async function loadPage({ scripts = 'min', storage = {}, seed = 1 } = {}) {
  const errors = [];
  const alerts = [];
  let state = seed;
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => {
    if (error.type !== 'unhandled-exception' || !/ReferenceError: require is not defined/.test(error.cause?.stack || error.message)) {
      errors.push(error);
    }
  });
  let html = fs.readFileSync(PAGE, 'utf8');
  if (scripts === 'source') {
    for (const name of SOURCE_NAMES) html = html.replace(`./js/${name}.min.js`, `./js/${name}.js`);
  }
  const dom = new JSDOM(html, {
    url: pathToFileURL(PAGE).href,
    runScripts: 'dangerously',
    resources: {
      interceptors: [requestInterceptor((request) => {
        const parsed = new URL(request.url);
        if (parsed.protocol !== 'file:') return new Response('', { status: 403 });
        return undefined;
      })],
    },
    virtualConsole,
    beforeParse(window) {
      window.alert = (message) => alerts.push(message);
      window.Math.random = () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
      };
      const values = new Map(Object.entries(storage).map(([key, value]) => [key, String(value)]));
      Object.defineProperty(window, 'localStorage', { configurable: true, value: {
        get length() { return values.size; },
        key(index) { return [...values.keys()][index] ?? null; },
        getItem(key) { return values.get(String(key)) ?? null; },
        setItem(key, value) { values.set(String(key), String(value)); },
        removeItem(key) { values.delete(String(key)); },
        clear() { values.clear(); },
      } });
    },
  });
  try {
    await new Promise((resolve) => dom.window.addEventListener('load', resolve, { once: true }));
    const check = () => {
      if (errors.length) throw new AggregateError(errors, 'Unexpected jsdom script error');
    };
    check();
    // Errors of a click arrive after the load, so check again at the end.
    const close = () => {
      dom.window.close();
      check();
    };
    return { window: dom.window, alerts, close };
  } catch (error) {
    dom.window.close();
    throw error;
  }
}

module.exports = { loadPage };
