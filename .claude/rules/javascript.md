---
globs: ["docs/local/*.js", "docs/main.js", "test/**/*.js"]
---
# JavaScript Development Rules

- Do not edit shared page files in `docs/` by hand. Change them in reversigo and sync a tag with `scripts/shared-page.sh`.
- Put app-specific browser code and assets in `docs/local/`.
- Preserve the existing line endings in `docs/main.js`.
- Do not add Biome rule exclusions; keep the existing exception for `gulpfile.js` only.
- Keep tests deterministic. Fix `Math.random` when testing CPU play.
- Follow TDD: write a failing test, make it pass, then refactor.
