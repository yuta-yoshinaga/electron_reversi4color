# Repository Instructions

## Overview

This is a four-color, four-player Reversi game. Play is either one person against three CPUs or four people. `docs/` is the web page and the Electron application (`docs/main.js`, `docs/package.json`). Demo: https://yuta-yoshinaga.github.io/electron_reversi4color/. GitHub Pages publishes `/docs` from `master`, so merging to `master` publishes the site. `develop` is the default branch and PR target.

## Required tools

Use the Node.js version in `.node-version`. Hooks also require `jq` and `python3`.

## Commands

- `npm ci` installs root development tools, including Electron 45.8.3. Run `npx install-electron` to install the Electron binary, then `npm start` to launch `docs/`. The app manifest is `docs/package.json`.
- `npm test` runs the Node tests.
- `node --test test/golden.test.js` runs the ordinary golden games.
- `npm run coverage` checks `docs/js` line and branch coverage at 80% each.
- `npm run lint` runs Biome.
- `bash scripts/shared-hooks.sh check` verifies shared hooks (requires network access).
- Run all hook tests in parallel: `ls .claude/hooks/*.test.sh .claude/hooks/lib/*.test.sh .agents/hooks/*.test.sh | xargs -P 8 -I{} sh -c 'bash {} >/dev/null 2>&1 || echo "FAIL {}"'`.
- For real browser and Electron tests, run `cd e2e && npm ci`, install browsers with `npx playwright install chromium webkit`, then use `npm test -- --project=chromium`, `npm test -- --project=webkit`, or `xvfb-run -a npm test -- --project=electron`. Electron testing also needs root `npm ci` and `npx install-electron`.
- `node win-build.js` builds the Windows app with the Electron version of `package.json`; the `*-build.bat` files build one platform each. `gulp create_windows_installer` then builds the Windows installer; it needs `gulp` and `electron-windows-installer`, which this repository does not install. Electron 45 does not run on Windows 7 or 8.

## Architecture

`docs/index.html` loads `ReversiPoint.min.js`, `ReversiHistory.min.js`, `ReversiAnz.min.js`, `Reversi.min.js`, `ReversiSetting.min.js`, `ReversiPlay.min.js`, and `func.min.js`, in that order. The `.js` files are source files and are not loaded by the page. Change the `.js` and `.min.js` together; there is no minify script. Their headers name original `.ts` files, but no `.ts` files exist here, so edit the `.js` files directly. `test/page.test.js` loads both script forms and checks their page behavior.

- `ReversiPoint` stores a board coordinate.
- `ReversiHistory` records one move: a color and a point. `Reversi` keeps the list of moves.
- `ReversiAnz` stores analysis values.
- `Reversi` implements board rules, moves, scores, passes, history, and analysis.
- `ReversiSetting` stores game and display settings.
- `ReversiPlay` runs the game, CPU turns, and UI-facing game state.
- `func.js` connects the game to page controls and rendering.

`docs/local/engine.js` answers the commands of the shared page of reversigo without a server, as one file that is written by hand. The page does not load it yet.

`mPlayer` must be 1 through 4; 0 makes `ReversiPlay.reset()` never return.

## Testing

`test/golden.test.js` plays fixed-random games through both `.js` and `.min.js` to completion, compares recorded values, and checks legal moves against an independently written rules implementation. `test/golden-hard.test.js` keeps the hard setting in a separate file because one game takes seconds and `node --test` runs files concurrently. `test/result.test.js` checks the message for a win, a loss and a tie, and that an opening which leaves the person without a legal move is drawn again. `test/engine.test.js` plays with `docs/local/engine.js` through its commands and compares every reply with rules written separately. `test/page.test.js` checks page rendering, moves, color conversion, and settings with both minified and source scripts. `test/main.test.js` checks the Electron window lifecycle using a fake Electron module. `test/support/page.js` loads `docs/index.html` in jsdom with deterministic randomness and local resources only. Change recorded values only for an intentional behavior change and explain why in the commit.

## Git workflow

Use Conventional Commits. Commit, push, and merge only with the user's explicit instruction in that session. PRs target `develop`; merging to `master` publishes the Pages site. A push to `master` runs `release-tag.yml`, which creates the next tag and GitHub Release.

## Updates

`renovate.json` proposes updates against `develop` on Mondays, Asia/Tokyo, seven days after a release, and never merges them automatically.

Shared hooks are copied from `go_trumpcards`. Fix them in `go_trumpcards`, then update this repository with `scripts/shared-hooks.sh sync <SHA>`.

## Hooks and skill routing

Hooks in `.claude/hooks/`: `bulk-add-guard`, `git-restore-guard`, `proc-kill-guard`, `unquoted-heredoc-backtick-guard`, `worktree-branch-guard`, `commit-sanity`, and `npm-gate`. `npm-gate` runs lint and tests in parallel on a commit that includes JavaScript, HTML or tool settings, and checks for conflict markers in a one-line `git add && git commit` command. It needs `node_modules/`: run `npm ci` first. `npm-gate` is specific to this repository.

The other hooks are copies of the versions in `go_trumpcards`, listed in `.claude/hooks/shared-hooks.manifest`; CI checks the copies. `.agents/hooks/git-safety-guard` and `git-restore-guard` share the shell parser `.claude/hooks/lib/shell_segments.py`.

Hooks run before a command is approved, so start Python with `-I`, and in another repository do not run git commands that read the work tree (`status`, `diff`, `ls-files`): they start the program in its `core.fsmonitor`.

Use the `land-pr` skill to check whether a pull request is ready, the `mutation-proof` skill to show a test catches a regression, and the `vacuous-test-hunter` agent to review test assertions. JavaScript rules are in `.claude/rules/javascript.md`. When a job of `ci.yml` is renamed, change its name in `merge-gate.sh` and `skill-scripts.test.sh` too.

## Known debt

jQuery 1.12.4 is old. Biome rules are disabled for existing code in `docs/**` and `gulpfile.js`.
