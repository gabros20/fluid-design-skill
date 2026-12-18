# fluid-design CLI internals

The maintainer map of fluid-design 3: the runtime scripts in `skills/fluid-design/scripts/`, the
repository's `scripts/dev/`, and the suites in `tests/`. Node 20+, ESM, no runtime dependencies;
`fluid verify` loads Playwright from the project it runs in.

## Layout

```
skills/fluid-design/
  bin/fluid                 node entry: runs scripts/cli/index.mjs
  scripts/cli/              the fluid command
    index.mjs               routing, HELP (and the per-command --help built from it), error handling
    args.mjs                flag parsing (--no-x → false), WxH, positive ints, factors, enums
    ui.mjs                  colours, fail(), tables, the binary flag and needsNode()
    files.mjs               the project on disk: load (refusing a v2 config), diff the output, write it
    commands/               init, add, generate (+ watch), audit (+ check), explain, verify, migrate
  scripts/lib/              the core
    spec.mjs                SKILL_VERSION, the config descriptor, validation, the JSON Schema, config.md rows
    model.mjs               the size expressions (rem, vw, svh terms; min/max/clamp), CSS printing, evaluation
    project.mjs             finding the config, DTCG reading, merging sources into tokens
    emit/css.mjs            fluid.css: registrations and the five layers
    emit/stacks.mjs         _index.scss, tailwind.css, fluid.js, fluid.d.ts
    emit/output.mjs         every generated file for a config, the zoom files, the README
    emit/runtime-assets.mjs GENERATED: the zoom runtime as strings, so the binary needs no files
    audit.mjs               the source rules (each with level, reason, fix)
    css-scan.mjs            declarations with file, line and enclosing at-rules, from CSS, SCSS and <style> blocks
    migrate.mjs             v2 config and settings to v3, unit rewrites
    skip-dirs.mjs           folders every scan skips (node_modules, vendor, build and test output, agent and skill folders)
  assets/
    fluid.config.json       GENERATED: the example config
    fluid.config.schema.json GENERATED
    output/{css,scss,tailwind}/ GENERATED: the example's output per styling, for reading
    runtime/fluid-zoom.js   the zoom runtime source (+ .d.ts, zoom-debug.html)
  references/config.md      GENERATED from spec.mjs

scripts/dev/   generate-fluid.mjs (all GENERATED files, --check), build-bin.mjs, bin-entry.mjs
tests/         unit/, compile.test.mjs, browser/, stacks/, bench/, zoom-detect.mjs, fixtures/configs/
```

## One source for every number

`spec.mjs` describes the config once: field, type, default, bounds and the doc line. Validation,
defaults, the JSON Schema and `references/config.md` all come from it, so they cannot disagree.
`model.mjs` describes every size once, as an expression tree; the same tree prints the CSS
(`css()`), computes the px value at a window (`evaluate()`), and backs `fluid explain` and
`fluid verify`'s expected values. A formula never appears twice.

## The model

For a token with drawn desktop N, phone P, role damping d, frame F×H, phone width W, root R and the
width sizes stop at G:

- frame mode, desktop: layout `N/F·100vw`; type `max(N/F·100vw, (1−d)·N/R rem + d·N/F·100vw)`; both
  `min(…, N·G/F/R rem)`. In the fit scope each vw term becomes `min(vw-term, N/H·100svh)`.
- frame mode, phone and tablet: `clamp(min·P/R rem, (1−d)·P/R rem + d·P/W·100vw, max·P/R rem)`.
- range mode: the line through (W, P) and (F, N), clamped.
- static mode: rem per band.
- `--fluid-k` is computed ×1000 and divided by 1000, because Firefox rounds small lengths to 1/60px.
- Zoom (`zoom: true`) multiplies the vw terms of type tokens by `var(--fluid-zoom, 1)`.

## Generated files and their checks

`node scripts/dev/generate-fluid.mjs` writes `runtime-assets.mjs` first, then the example config,
the schema, `assets/output/*` and `references/config.md`. With `--check` it reports stale or extra
files and runs the invariants on the example in all three modes and on every
`tests/fixtures/configs/*.json`: no motion or overflow properties; no guard errors from the audit;
exact at the frame and phone widths; held past `growUntil`; the fit value never larger; range exact
at its ends; static without vw; never shrinking as the window widens within a band.

## The CLI's rules

- Errors are thrown and turned into a message and exit code in `run()`: 1 for a failed check, 2 for
  usage and config errors. `generate --watch` survives an invalid save.
- A generated file carries `GENERATED from fluid.config.json` in its first line. `writeOutput`
  refuses to overwrite a file without it (unless `--force`) and deletes its own files that the
  config no longer produces.
- Commands never spawn the CLI: everything runs in process, so the compiled binary (no Node) works.
  `verify` is imported dynamically and refuses to run in the binary.

## Tests

| Command | Suite |
|---|---|
| `npm test` | generate `--check` with the invariants, `tests/unit`, `tests/zoom-detect.mjs` |
| `npm run test:compile` | Sass (no deprecation warnings) and Tailwind 4 compiles of the output |
| `npm run test:browser` | `tests/browser`: verify in every mode, fallback simulations, the scroll-animation compat scene (set `SCROLL_SKILL` or keep the sibling repository) |
| `npm run test:stacks` | `tests/stacks`: HTML, Astro and Next fixtures generated, checked, built, served and verified |
| `npm run test:all` | all of the above |
| `npm run bench` | the cost table in `references/performance.md` |
| `npm run verify` | `scripts/check-sync` (the skill lint) and `npm test` |

`ENGINES=chromium npm run test:browser` limits the browser suites to one engine.
