# Agent guide — fluid-design-skill

This repository packages one independently versioned runtime skill: `fluid-design`. The GitHub and
plugin package name is `fluid-design-skill`; the runtime identifier and Codex invocation are
`fluid-design` and `$fluid-design`. The same source ships the `fluid` CLI as the npm package
`fluid-design-cli` and as standalone binaries, so a change to the runtime pack reaches agents, npm
users and binary users at once.

## Ownership boundary

`fluid-design` owns making a page the right size: the size tokens read off the design frame (frame,
range and static modes), the height arm (`data-fluid-fit`), the fallback layers of the generated
CSS, the output per framework (HTML, Astro, Next.js) and styling (CSS, Sass, CSS Modules, Tailwind
4), media sizing, mobile viewport units, reader font size and browser zoom, the source audit, and
the verification of all of it.

It does not own animation: never add motion to this pack, and never let `fluid.css` write
`transform`, `translate`, `scale`, `opacity`, `overflow` or `will-change` (the scroll-animation pack
and other motion code own them). What motion code may rely on is listed in
`skills/fluid-design/references/contract.md` §6. Colour systems and component libraries are out of
scope too.

## Layout: runtime vs repository tooling

| Path | What | Ships in |
|---|---|---|
| `skills/fluid-design/` | the runtime pack: `SKILL.md` (the router), `references/`, `agents/openai.yaml`, `assets/` (example config, schema, generated output per styling, the zoom runtime), `bin/fluid`, `scripts/{cli,lib}` | `install.sh`, `npx skills add`, npm (`package.json` `files`), the binaries |
| `scripts/dev/` | `generate-fluid.mjs` (regenerates everything derived from `spec.mjs` and checks the invariants), `build-bin.mjs` + `bin-entry.mjs` (standalone binaries into `dist/`) | nothing |
| `scripts/` | the skill-family gate: `check-sync`, `lint-skill`, `count-skill-tokens`, `init`, `test-init` | nothing |
| `tests/` | `unit/`, `compile.test.mjs`, `browser/` (verify, fallback, scroll-animation compat), `stacks/` (HTML, Astro, Next fixtures), `bench/`, `zoom-detect.mjs`, `fixtures/configs/` | nothing |
| `evals/` | activation, traversal, output (with `evals.json` + `grade.mjs`) and compression-ablation fixtures | nothing |
| `docs/` | installation, usage (the by-hand guide), recipes, CLI internals, `designs/`, `research/` | nothing |
| `site/`, `remotion/` | the visual guide and its video | nothing |
| `install.sh` · `install-cli.sh` · `install-cli.ps1` | install the skill · install the binary | — |

## Invariants

- **Never hand-edit a generated file.** Every config field, with its default, lives in
  `skills/fluid-design/scripts/lib/spec.mjs`; every size formula in `scripts/lib/model.mjs`.
  `assets/fluid.config*.json`, `assets/output/**`, `scripts/lib/emit/runtime-assets.mjs` and
  `references/config.md` (under `skills/fluid-design/`) are written by
  `node scripts/dev/generate-fluid.mjs` (`npm run generate`). The stack fixtures' generated folders
  come from `fluid generate`.
- **Run `node scripts/dev/generate-fluid.mjs --check` after any model, spec, emitter or runtime
  change.** It fails when a generated file is stale, a config breaks an invariant (exact at the
  frame and phone, held past `growUntil`, fit never larger, no motion or overflow property, no
  unguarded unit), or `package.json` disagrees with `SKILL_VERSION`. `npm test` runs it.
- **Fallbacks are part of the output.** A new unit or function in `fluid.css` goes behind `@supports`
  with a plain value before it; the audit run inside `--check` enforces it, and
  `tests/browser/fallback.test.mjs` proves it in three engines.
- **Versions agree.** `package.json`, `.codex-plugin/plugin.json`, `SKILL_VERSION` in `spec.mjs`
  and the newest released `CHANGELOG.md` heading (`## [x.y.z] — YYYY-MM-DD`) carry the same
  version. `generate-fluid.mjs --check` enforces the first and third, `scripts/check-sync` the
  second and fourth, `release.yml` the tag against the first two. No version in `SKILL.md`.
- **The runtime pack is self-contained.** Nothing under `skills/fluid-design/` imports from
  `scripts/`, `tests/` or `evals/`, and no link in `SKILL.md` or a reference escapes the skill
  root.
- **`SKILL.md` is the router.** Frontmatter is `name` and `description` only. Every reference is
  linked directly from it and opens with `Purpose`, `Read when`, `Skip when`, `Inputs`,
  `Produces`, with an early `## Contents` past 100 lines. Put conditional depth in the smallest
  owning reference, not in `SKILL.md`.
- **Every command, flag, setting and path in docs exists.** The CLI's `--help` and
  `references/config.md` are the source; check before writing one into the README, `docs/` or a
  reference.
- **Rules keep their reasons.** Most rules in `references/` record the bug that paid for them.
  Change one only with the evidence, and keep the why next to it.

## Validation

```bash
npm test                  # generate --check with the invariants, unit tests, zoom-detect
npm run verify            # scripts/check-sync (the skill-family gate), then npm test
npm run test:compile      # Sass and Tailwind compiles
npm run test:browser      # verify, fallback and scroll-animation compat in Chromium, Firefox, WebKit
npm run test:stacks       # HTML, Astro and Next fixtures built and verified
npm run bench             # the cost table in references/performance.md
node scripts/dev/build-bin.mjs --target host --smoke   # needs bun
scripts/count-skill-tokens
```

[CONTRIBUTING.md](CONTRIBUTING.md) has where each kind of change goes and the release steps.

## Commits and pushes

- Conventional commit messages: `feat(cli): …`, `fix(engine): …`, `docs: …`, `chore: …`.
- Stage only the paths you changed; other work may be in progress in the same tree.
- Commit when asked. Never push, tag or publish unless the user asks: a pushed `v*` tag runs
  `release.yml`, which creates a GitHub Release and publishes to npm.
