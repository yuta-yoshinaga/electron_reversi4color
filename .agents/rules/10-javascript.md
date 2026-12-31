---
trigger: always_on
---
# JavaScript Rules

- Use TDD: write a failing test, make it pass, then refactor.
- Keep tests deterministic. Fix `Math.random` when testing CPU play.
- When changing `docs/js/X.js`, make the same change to `docs/js/X.min.js`.
- Preserve CRLF line endings in `docs/`.
- Do not add Biome rule exclusions; disabled rules correspond to existing violations in `docs/**` and `gulpfile.js`.
