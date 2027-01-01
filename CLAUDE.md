# Repository Instructions

## Overview

This is a four-color, four-player Reversi game. Play is either one person against three CPUs or four people. `docs/` is the web page and the Electron application (`docs/main.js`, `docs/package.json`). Demo: https://yuta-yoshinaga.github.io/electron_reversi4color/. GitHub Pages publishes `/docs` from `master`, so merging to `master` publishes the site. `develop` is the default branch and PR target.

## Required tools

Use the Node.js version in `.node-version`. Hooks also require `jq` and `python3`.

## Commands

- `npm ci` installs root development tools, including Electron 45.8.3. Run `npx install-electron` to install the Electron binary, then `npm start` to launch `docs/`. The app manifest is `docs/package.json`.
- `npm test` runs the Node tests.
- `npm run coverage` checks `docs/local` line and branch coverage at 80% each.
- `npm run lint` runs Biome.
- `bash scripts/shared-hooks.sh check` verifies shared hooks, and `bash scripts/shared-page.sh check` the shared page (both require network access).
- Run all hook tests in parallel: `ls .claude/hooks/*.test.sh .claude/hooks/lib/*.test.sh .agents/hooks/*.test.sh | xargs -P 8 -I{} sh -c 'bash {} >/dev/null 2>&1 || echo "FAIL {}"'`.
- For real browser and Electron tests, run `cd e2e && npm ci`, install browsers with `npx playwright install chromium webkit`, then use `npm test -- --project=chromium`, `npm test -- --project=webkit`, or `xvfb-run -a npm test -- --project=electron`. Electron testing also needs root `npm ci` and `npx install-electron`.
- `node app-build.js <version> <platform> <arch>` builds the app. `installer/reversi4color.iss`, `installer/linux.sh`, and `installer/mac.sh`, with `.github/workflows/windows-installer.yml`, `linux-package.yml`, and `mac-package.yml`, build and test the installers. `test/windows-installer.ps1` and `test/linux-package.sh` run only in CI because they change system settings. `mac.sh` and `mac-package.sh` require macOS. The icons `installer/icon.png` and `installer/icon.icns` were made from the 256px `docs/local/icon.ico`. The Mac app has no developer signature; it uses ad-hoc signing only. Electron 45 does not run on Windows 7 or 8.

## Architecture

The page comes from reversigo, at the release in `scripts/shared-page.version`. Do not edit `docs/index.html`, `docs/manifest.json`, `docs/js/`, `docs/css/`, `docs/images/` or `docs/fonts/` by hand: change them in reversigo and run `scripts/shared-page.sh sync <tag>`, which replaces them and adapts the start line, the texts and the addresses of `index.html` and `manifest.json`. CI compares them byte by byte. `docs/page-server-contract.md` in reversigo describes what the page sends and expects.

Files of this repository live in `docs/local/`, so that a sync keeps them:

- `engine.js` answers the commands of the page in the browser, without a server: rules, CPU players, undo, results, and the stored game. It is one file that is written by hand; there is no build step. It also takes over the settings of the page before the shared one (`appSetting2`).
- `icon-sm.png` and `icon.ico` are the icons of the window and of the Windows app.
- `updater.js` runs only in packaged apps. Its `/UPDATE=1` installer argument and `Reversi4Color-Setup-<version>.exe` asset name with its SHA-256 digest must stay in sync with `.iss`, and release tags must stay plain `x.y.z`. Released versions depend on these names and arguments, so changing them can prevent older apps from updating.

All pages of yuta-yoshinaga.github.io share one `localStorage`. Do not change the name `electron4color` in its keys, or players lose their game, settings and record.

Several colors with the most stones are a draw, but a person against the CPUs who is not among them has lost. reversi4colorphp does the same; reversi4colorjava calls only four equal counts a draw.

`docs/main.js` and `docs/package.json` are the Electron app. Keep the CRLF line endings of `docs/main.js`.

## Testing

`test/engine.test.js` plays through the commands of `docs/local/engine.js` and compares every reply with rules that are written separately. Its recorded games come from the program of 2017; change them only for an intentional behavior change and explain why in the commit. `test/main.test.js` checks the Electron window lifecycle using a fake Electron module. `e2e/` plays in the real page: `page.spec.js` over http and from a file, `electron.spec.js` in Electron.

## Git workflow

Use Conventional Commits. Commit, push, and merge only with the user's explicit instruction in that session. PRs target `develop`; merging to `master` publishes the Pages site. After every distributable has passed its test, a push to `master` creates the tag and release with all distributables attached.

## Updates

The workflow Shared Page Update looks for a new release of reversigo on Mondays and opens a pull request.

`renovate.json` proposes updates against `develop` on Mondays, Asia/Tokyo, seven days after a release, and never merges them automatically.

Shared hooks are copied from `repo-standards`. Fix them in `repo-standards`, then update this repository with `scripts/shared-hooks.sh sync <SHA>`.

## Hooks and skill routing

Hooks in `.claude/hooks/`: `bulk-add-guard`, `git-restore-guard`, `proc-kill-guard`, `unquoted-heredoc-backtick-guard`, `worktree-branch-guard`, `commit-sanity`, and `npm-gate`. `npm-gate` runs lint and tests in parallel on a commit that includes JavaScript, HTML or tool settings, and checks for conflict markers in a one-line `git add && git commit` command. It needs `node_modules/`: run `npm ci` first. `npm-gate` is specific to this repository.

The other hooks are copies of the versions in `repo-standards`, listed in `.claude/hooks/shared-hooks.manifest`; CI checks the copies. `.agents/hooks/git-safety-guard` and `git-restore-guard` share the shell parser `.claude/hooks/lib/shell_segments.py`.

Hooks run before a command is approved, so start Python with `-I`, and in another repository do not run git commands that read the work tree (`status`, `diff`, `ls-files`): they start the program in its `core.fsmonitor`.

Use the `land-pr` skill to check whether a pull request is ready, the `mutation-proof` skill to show a test catches a regression, and the `vacuous-test-hunter` agent to review test assertions. JavaScript rules are in `.claude/rules/javascript.md`. When a job of `ci.yml` is renamed, change its name in `merge-gate.sh` and `skill-scripts.test.sh` too.
