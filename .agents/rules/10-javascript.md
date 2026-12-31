---
trigger: always_on
---
# JavaScript Rules

- Use TDD: write a failing test, make it pass, then refactor.
- Keep tests deterministic. Fix `Math.random` when testing CPU play.
- Do not edit shared page files in `docs/` by hand. Change them in reversigo and sync a tag with `scripts/shared-page.sh`.
- Put app-specific browser code and assets in `docs/local/`.
- Preserve the existing line endings in `docs/main.js`.
- Do not add Biome rule exclusions; keep the existing exception for `gulpfile.js` only.
