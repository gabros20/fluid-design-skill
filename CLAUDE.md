# Claude Code repository guide

Read [AGENTS.md](AGENTS.md) before changing runtime behaviour and
[CONTRIBUTING.md](CONTRIBUTING.md) before preparing a release. Keep `fluid-design` focused on making
the page the right size (tokens from the design frame, the height arm, CSS fallbacks, the output per
framework and styling, media, mobile viewports, browser zoom and verification); animation is out of
scope.

The runtime pack is `skills/fluid-design/`; everything else is repository tooling. Never hand-edit a
generated file: change `skills/fluid-design/scripts/lib/spec.mjs`, `model.mjs` or the emitters and run
`node scripts/dev/generate-fluid.mjs` (then `--check`). Keep `package.json`,
`.codex-plugin/plugin.json`, `SKILL_VERSION` and the newest `CHANGELOG.md` release in step. Run
`npm run verify` (`scripts/check-sync`, then `npm test`) after every runtime, routing, metadata,
documentation or evaluation change. Commit only the paths you changed, with conventional messages;
never push or tag unless asked.
