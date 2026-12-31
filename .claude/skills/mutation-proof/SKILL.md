---
name: mutation-proof
description: Prove a Node `node --test` test detects a targeted code change by running it once with a literal mutation and again after restoration.
allowed-tools: Read, Grep, Glob, Bash
argument-hint: "<file> <old-literal> <new-literal> -- <test command...>"
---

# Mutation Proof

Use this after adding a test that claims to cover a branch:

```bash
bash .claude/skills/mutation-proof/scripts/mutate.sh docs/js/ReversiPlay.min.js 'あなたの勝ちです。' 'x' -- node --test test/golden.test.js
```

Choose a mutation that breaks the behavior asserted by the test. The literal must match exactly once; zero or multiple matches abort. The script restores the original file before the second run and on interruption. It preserves the file's line endings, including CRLF.

`PROVEN` means the mutated run failed and the restored run passed. Any nonzero exit counts as a failure, so read the output: a syntax or startup error under mutation proves nothing. `NOT PROVEN` means the test passed under mutation. `BROKEN BASELINE` means the restored test failed. The script reads the failure count from `ℹ fail N` (spec reporter) or `# fail N` (tap reporter); either missing summary means zero. More than the default three failures triggers a collateral failure warning. Set `MUTATION_MAX_FAILURES` to change that threshold: a change to the board rules fails all the whole-game tests of that file form together, which is expected.

The test loader reads `.js` and `.min.js` independently, so mutating one of them affects only that form. Use `node --test`; `npm test` also does not build these files.
