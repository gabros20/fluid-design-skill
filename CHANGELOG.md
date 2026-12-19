# Changelog

All notable changes to **fluid-design** are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[semantic versioning](https://semver.org/).

A release keeps `.codex-plugin/plugin.json`, the root `package.json` (`fluid-design-cli`),
`SKILL_VERSION` in `skills/fluid-design/scripts/lib/spec.mjs`, this changelog, git tag
`v<version>` and the matching GitHub Release in step. Runtime `SKILL.md` contains no version
metadata.

## [Unreleased]

## [3.2.0] — 2026-12-19

A value with `var()` is no safer than a custom property, and a minifier can delete the old value
written before a new one. Found on a site whose headings in container units fell back to body size in
older Safari despite a plain value written first.

### Changed
- **`unguarded-unit` covers any value with `var()`.** `font-size: var(--step-2); font-size:
  min(10cqi, var(--step-3));` is kept at parse time because `var()` defers validation, wins the cascade
  and fails at computed-value time: the earlier declaration is already gone. The rule (error) now flags
  a new unit mixed with `var()` outside a matching `@supports`, as it did for custom properties.
- **A size `@container` query is a guard for container units** in `unguarded-unit` and `no-fallback`:
  it applies only where the units exist. `@supports not (…)` and `or` conditions no longer count as a
  guard.
- **[fallbacks.md](skills/fluid-design/references/fallbacks.md)** §1 adds the `var()` case and the
  minifier note: at modern build targets Lightning CSS turns `min-height: 100vh; min-height: 100svh`
  into `min-height: 100svh` (and `overflow: hidden; overflow: clip` into `clip`), so when the floor is
  below the build targets the new value goes in `@supports`. §2 rules 1–2 and §5 (testing a built
  site) follow; fit.md and the site say the same.

### Fixed
- **`length-times-length` only flags a known length.** It rejected `calc(100vw * var(--masthead))`
  where `--masthead` is a unitless number. It now flags a length times `--fluid-k`, `--fluid-screen`,
  `--fluid-page-max`, `--fluid-gutter` or a token the project's config generates, and leaves a
  project's own properties alone.

## [3.1.1] — 2026-12-19

### Fixed
- **Paths use `/` on Windows.** `fluid init` wrote the output folder into `.prettierignore` with
  backslashes, which Prettier on another machine (or in CI) does not match, and `fluid add` printed the
  token file it edited as `tokens\sizes.tokens.json`. Both now use `/` on every OS. Found by the
  Windows CI job.

## [3.1.0] — 2026-12-19

One token foundation: a project's DTCG token files are the source of its sizes, the same files its
own token script reads for colour and motion. fluid-design generates the fluid sizes from them, and
the script keeps the rest.

### Added
- **Audit rule `typed-attr` (warning).** `attr()` with a type (`type(<number>)`, a unit, `%`) reached
  every engine only in December 2026 (Chrome 133, Firefox 155, Safari 27.3); before that the
  declaration is dropped, and an `@supports` guard only hides the loss. The fix in
  [fallbacks.md](skills/fluid-design/references/fallbacks.md) §2: a generated rule per value that sets a
  custom property, read with `var()`. Found on a site whose image focal points worked in Chrome only.
- **`fluid init` finds the token files.** `*.tokens.json` files in `tokens/`, `src/tokens/` or
  `design-tokens/` that hold fluid size tokens become the `source`, and the config keeps no sizes.
  `--tokens` takes a comma-separated list.
- **`fluid add` writes into the DTCG source** when the config has one: the file holding that name,
  else the first source, in the file's own units and layout. Only the edited token's lines change;
  key order, alignment and one-line or multi-line style are kept.
- **The min/max shape is read.** `$extensions.fluid.min` / `max` (the ends of a hand-written
  `clamp()`) is read as phone = min, desktop = max. In `range` mode with the script's viewport widths
  as `phone.width` and `frame.width`, the output is the script's `clamp()` character for character,
  plus the fallback layers. `fluid check` notes the shape; `fluid migrate --write` on a version 3
  project rewrites it to `$value` + `phone` without changing the CSS. `minVw` / `maxVw` in a token
  must match the config.
- The audit accepts `@supports (animation-timeline: …)` and anchor-positioning queries as guards
  for svh, lvh, dvh and container units: every browser with those features has the units.

### Fixed
- **The generated JavaScript type-checks as written.** `fluid.js` and the zoom runtime carry JSDoc
  types, so a project that type-checks JavaScript (`checkJs` under `strict`: Astro's strict preset
  with `checkJs`, many Next apps) accepts them; before, `astro check` failed on seven implicit
  `any`s. A new compile test runs `tsc` over the generated files.

### Changed
- `fluid.css` writes each fluid token once per band only when its value changes: in `range` mode,
  where one `clamp()` serves every width, the desktop block now holds only `--fluid-k` and
  `--fluid-screen` (about 40% smaller for a six-token scale). Computed sizes are unchanged.
- The audit and `fluid check` skip folders named `vendor`, `.astro`, `.svelte-kit`,
  `playwright-report` and `test-results`: third-party copies and generated output are not the
  project's CSS.

### Docs
- `references/migration.md` §5: moving a project with its own token script onto fluid-design;
  `references/tokens.md` §4 rewritten around DTCG files as the source.

## [3.0.0] — 2026-12-18

A rebuild on measurements. A bench of every sizing approach in three engines (cost per resize, per
scroll, per animation frame; fidelity against the drawn frame on real laptop windows; what an old
browser does with each pattern) replaced v2's single unit with named tokens, kept what v2 got right
(a proportional copy of the frame, damped type, the browser-zoom runtime, the CLI), and added the
fallback layer v2 lacked. `fluid migrate` converts a v2 project.

### Changed
- **Tokens instead of one unit.** Every drawn size is a named token with its desktop and phone value
  (`--text-body`, `--space-section`), written by `fluid add text-hero 120/48 --role display` or read
  from a DTCG design-token file. `--fluid-k` (one drawn px) covers one-off numbers. v2's
  `calc(N * var(--fluid))` ignored the reader's default font size and collapsed to 0 in Safari
  before 15.4; tokens are rem-based and guarded.
- **Three modes.** `frame` (default): proportional to the frame, exact at its width, type damped
  below it. `range`: a linear clamp between the phone and frame widths. `static`: rem values per
  band, for component systems. Same token names in every mode.
- **The frame is the design file's frame**, 1680×1050 by default (`--frame 1440x900` for others),
  and sizes **stop growing at the frame** (`growUntil: "frame"`), or at a set width (`1920`), or never.
- **Width drives the page; the height only inside `[data-fluid-fit]`.** v2 scaled the whole page by
  the tighter axis, which restyled everything on each height change (the iOS toolbar) and shrank
  long pages on short windows. Now a hero or a pinned stage opts in, and only it fits the height.
- **Stacks**: frameworks `html`, `astro`, `next`; stylings `css`, `scss`, `modules`, `tailwind`. StyleX
  reads the custom properties directly (`styling: "css"`); the Vite integration is gone (Vite is the
  `html` framework).
- **The Sass helpers are `_index.scss`**: `@use '…/styles/fluid'` (the folder). `@use '…/fluid/fluid'`
  resolves to `fluid.css` under Vite and Turbopack.
- **Zoom compensation applies to type tokens only**, so the page keeps fitting the zoomed window
  and larger text reflows in it (WCAG 1.4.4 and 1.4.10). Head files per framework:
  `zoom.classic.js`, `FluidHead.astro` (adds its CSP hash), `FluidHead.tsx` (nonce).
- **Size tokens are registered `@property <length>`**, which made a height-only resize free
  (0.4 → 0.07 ms per step in Chromium) and main-thread token animations a third cheaper.
- The CLI: `init`, `add`, `generate`, `check`, `explain`, `audit`, `verify`, `migrate`. `calc`,
  `probe`, `settings` and `explain --url` are gone (`explain <W>x<H>` and `verify <url>` replace them).
- SKILL.md and every reference rewritten: routing by framework and by styling, then by task.

### Added
- **CSS fallbacks that hold.** `fluid.css` is layered: static rem sizes, then the fluid sizes inside
  `@supports (width: min(1px, 1vw))`, `--fluid-screen` as `100svh` inside `@supports (height: 1svh)`,
  the height arm inside both, and `.fluid-page` with plain properties. A browser without a feature
  keeps the layer before it; nothing collapses. `references/fallbacks.md` has the rules, measured:
  a custom property with an unsupported unit falls to its initial value, so only `@supports` works.
- **`fluid audit` rules** for project CSS, with reasons and fixes: `unguarded-unit`,
  `unguarded-function`, `no-fallback`, `dvh-size`, `vh-without-svh`, `raw-font-size`,
  `length-times-length`, `unknown-fluid-prop`, `v2-unit`, `container-units-root`, `env-no-fallback`,
  `overflow-above-sticky`, `overflow-on-body`. It reads `<style>` blocks in `.astro`, `.vue`,
  `.svelte` and `.html` files.
- **`fluid verify <url>`** in Chromium, Firefox and WebKit: `build` (the served stylesheet is this
  config's), `fidelity` (within 0.5px of the model at seven windows), `fit`, `font` (a 20px reader
  font), `fallback` (every `@supports` rule removed), `perf`.
- **`fluid explain <W>x<H> [--fit] [--zoom] [--font]`**: every token in px and as a percentage of
  its drawn size, with a hint when a one-screen section would not fit.
- **DTCG input**: `source` lists design-token files; `$extensions.fluid` carries the phone and
  tablet sizes and the role.
- **`fluid.js`**: `px(name, el)`, `k(n, el)`, `DESKTOP_QUERY` and the frame numbers for motion code.
- **Compatibility with the scroll-animation pack** (3.1+): `data-fluid-fit` on a `motion-pin`
  stage fits its content to the screen while the stage keeps `100lvh`; `fluid.css` never writes
  `transform`, `translate`, `scale`, `opacity`, `overflow` or `will-change`. Tested with a pin, a
  rail and a marquee in three engines.
- **Tests**: stack fixtures (HTML; Astro 7 with Sass, a CSS Module and CSP; Next 16 with Tailwind 4
  and a CSS Module) built and verified in three engines; fallback simulations; the compat scene;
  `npm run bench`.
- `fluid init` adds a `fluid` script to `package.json` (`npm run fluid -- check`), as 2.1 did.

### Removed
- v2's units (`--fluid`, `--fluid-display`, `--fluid-copy`, `--fluid-ui`, `--fluid-chrome`), the
  landscape band, the generated `base.css` (keep your own reset; its overflow guard broke sticky
  pins), the `fluid-*` Tailwind utility families, `cn`/tailwind-merge integration, limits and scopes
  classes (a fit scope and `growUntil` replace them), and the v2 example projects (in git history at
  `v2.1.1`).

## [2.1.1] — 2026-10-05

### Fixed
- **`fluid check` and the audit skip agent folders and installed skills.** A project that keeps the
  skill in its repo (`.claude/skills/fluid-design/`, so the whole team's agent loads the same
  version) failed `check` on the skill's own template CSS: 70 false problems on the first
  production site. Both scans now skip `.claude`, `.agents`, `.codex`, `.cursor`, `.gemini`,
  `.opencode`, `.grok`, `.hermes` and any folder with a `SKILL.md`, from one shared list
  (`scripts/lib/skip-dirs.mjs`, which also ends the two scans' slightly different lists). The skill
  stays removable: nothing in a project depends on it.

## [2.1.0] — 2026-10-01

Lessons from the first production site built on v2: what a team actually reached for, what it
hand-wrote because the pack had no answer, and which defaults it had to override on every band.

### Added
- **Box sizes on every type role.** `fluid-<role>-h-*`, `-w-*`, `-size-*`, `-p-*`, `-px-*`, `-py-*`
  and `-gap-*` (Tailwind), on the role's own unit: a button, chip or icon keeps its proportion to the
  label inside it (`fluid-copy-14/20` text in a `fluid-copy-h-56` button). Before this, buttons were
  hand-written as `h-[calc(56*var(--fluid-copy))]`. `cn` merges them with their Tailwind groups.
  SCSS and StyleX already had a function per role that works on any property.
- **`fluid-bleed-x`** (Tailwind utility, `.fluid-bleed-x` class, SCSS mixin): a strip that reaches
  the window's edges from inside a `fluid-container` and pads back in, so its content still lines up
  with the container's (a carousel track).
- **A `fluid` script.** `fluid init` adds `"fluid": "npx fluid-design-cli@2"` to `package.json`
  (when there is none), so the whole team and CI run `npm run fluid -- check` without the skill
  installed.
- The generated `README.md` is rewritten in plain words: the idea, setup, a *which class for what*
  table, tuning, the CLI, the bands.
- **Audit rule `arbitrary-fluid-calc`** (info, Tailwind): an arbitrary value that spells out a
  generated utility, such as `h-[calc(56*var(--fluid-copy))]`, gets the utility as the fix
  (`fluid-copy-h-56`). It reads whole files, since class strings often live in constants; on the
  production site it found 18 hand-written button sizes. The audit also treats `fluid-<role>-h-*`
  and `fluid-ui-h-*` as the same property as `fluid-h-*`.

### Changed
- **Tablet and landscape default to full width.** Their container width now defaults to the
  desktop breakpoint (wider than any window in those bands) with a 32px gutter, instead of holding
  the phone design to the phone's 560 column, which read as a phone floating on a tablet. The
  defaults are fallbacks for designs with no tablet or landscape frame. To keep the old look, set
  `--fluid-tablet-container-width: 560; --fluid-tablet-container-padding: 24;` (and the same for
  `landscape`).
- **The container gutter never drops below the safe-area inset.** `--fluid-container-padding` is
  now `max(drawn padding, env(safe-area-inset-left), env(safe-area-inset-right))`: a phone on its
  side under `viewport-fit=cover` keeps content clear of the notch, and everything that reads the
  padding (`fluid-bleed-x`) follows. Without notch insets nothing changes.
- **Less in the generated folder.** `settings.reference.css` and `fluid.css-data.json` are written
  only with the new `output.editor: true` (the site never reads them; `fluid settings` prints the
  same list). `fluid init` turns it on, and wires the autocomplete, only in a project that already
  keeps `.vscode/settings.json`.
- **No schema copy in the project.** `fluid init` and `fluid migrate` point `$schema` at the
  published schema instead of writing `fluid.config.schema.json` next to the config.
  `fluid generate` in a project set up before 2.1 (a local `$schema`) prints a one-line tip for
  each upgrade step: the schema URL, and the `fluid` npm script.
- **`fluid migrate` keeps a v1 site's tablet and landscape look.** v1 held both to the phone's 560
  column and 24 gutter unless `mobile.column` said otherwise; migrate now writes those as explicit
  settings, so the new full-width default does not change a migrated site.
- `fluid init --help` lists `--interactive` and `--force`.
- **`fluid-scale.md` is split by topic** (about 8,200 tokens down to 3,200): it keeps the model and
  the base unit; `units.md` (type roles, damping, the ui unit, header height, container units, adding
  a role), `bands.md`, `limits-and-scopes.md` and `browser-zoom.md` take the rest, each routed
  directly from `SKILL.md`. Every section link in the references, the CLI messages, the runtime
  comments and the docs points at the new place; a few CLI messages that pointed at the wrong
  section before the split are corrected too.
- The docs, site, video and skill now say where the artboard comes from: it is the desktop frame
  your designer draws on, set as `--fluid-desktop-base-width` / `-base-height` (1440×900 is only
  the default), with `--fluid-desktop-container-width` as the content box's widest size. The skill
  reads the frame size off the design instead of keeping 1440; only a canvas wider than a screen
  (1680×900) keeps the screen size as its base.
- The setting descriptions in `fluid settings`, `fluid.ts` and editor autocomplete use the same
  wording.

## [2.0.0] — 2026-09-25

The first published release. Earlier versions (v1, never tagged) were used from a clone; v2 splits
configuration into structure and settings, adds the `fluid` CLI and three distribution channels, and
adopts the skill-template repository layout.

### Added
- **One spec** (`skills/fluid-design/scripts/lib/spec.mjs`) for every structure key and setting:
  the JSON Schema, the generated `references/config.md`, every `@property` default and the settings
  lint all derive from it.
- **Structure vs settings.** `fluid.config.json` (about a dozen lines) decides which bands, type
  roles and outputs exist; every number (artboards, scale min/max, per-band damping, container,
  header, limits) is a CSS variable set in the project's own `:root`, live, with no regenerate:
  43 at the default structure, 30 registered with their defaults and 13 optional (unset = off, or
  falls back to the phone value). An invalid value falls back to its default.
- **Bands.** Phone (a 390 artboard), tablet, landscape phone and desktop, each scaling its own
  artboard, with exclusive Tailwind band variants `fluid-phone:`, `fluid-tablet:` and
  `fluid-landscape:`. `bands.phone: false` keeps a flat 1px below desktop.
- **Custom type roles** (`roles`), each with its own unit, utility, damping settings and helpers.
- **Browser zoom (WCAG 1.4.4).** A runtime measures the zoom so fluid type follows Cmd/Ctrl +:
  Chromium and Safari detection paths (Firefox gated off), CSP nonce and published SHA-256, a Next
  `<FluidHead />`, a Vite `fluidPlugin()`, and a classic `zoom.classic.js` for everything else.
- **The `fluid` CLI:** `init` (stack and framework detection, questions on a terminal, every
  answer also a flag), `generate` (hand-edit guard, CRLF- and formatter-safe, `--watch`), `check`
  (the CI gate: generated output current, settings lint with did-you-mean, source rules),
  `settings`, `explain` (every unit at a viewport and the source of each value; `--url` reads a live
  page with an OK / STALE / MISMATCH / V1 / MISSING verdict, `--at`, a scopes report), `probe`,
  `migrate` (v1 to v2), and the `calc`, `verify` and `audit` tools.
- **Limits and scopes:** `fluid-grow-until-*`, `fluid-shrink-until-*`, `fluid-ui-grow-until-*`,
  `fluid-off`, and `fluid-scope` for any setting on one subtree; `fluidPx(n, unit, el)` follows
  scopes.
- **`withFluid`**, a tailwind-merge plugin for projects that already have a `cn`.
- **Opt-in Tailwind families:** negative, logical, basis, scroll, space and rounded utilities.
- **Distribution:** the npm package `fluid-design-cli` and standalone binaries for macOS, Linux and
  Windows (`bun build --compile`), released with `SHA256SUMS` and installed by `install-cli.sh` /
  `install-cli.ps1`.
- **Audit rules** for the v2 API (`header-limit`, `cn-without-withfluid`,
  `band-variant-with-breakpoint`, `fluid-desktop-variant`, `limit-on-children`,
  `fluid-leading-ratio`), each with a self-tested fixture pair.
- **Autocomplete:** Tailwind IntelliSense for every `fluid-*` class, and `fluid.css-data.json` for
  settings in CSS files.
- **Verification:** `fluid verify` runs a viewport matrix plus a real browser-zoom row in Chromium,
  WebKit or Firefox; the repository's browser suites check the engine against a model in all three
  (18,840 checks) and the SCSS module (7,548 checks); CI also runs the no-browser suite and the
  standalone binary on Ubuntu, macOS and Windows.

### Changed
- The engine writes each formula once (on `:root` and every scope) with `min()`/`max()`/`calc()`
  only, the ×1000 precision form, and the desktop damping knee computed exactly instead of v1's
  rounded floor.
- Custom properties are namespaced (`--fluid-header-h`, `--fluid-safe-top`, …); `aliases: true`
  keeps the v1 names for a brownfield migration, and `fluid migrate --write` turns it on.
- The skill is scoped to layout, render, responsive and mobile work; animation is out of scope.
- The repository follows the gabros20 skill-template layout: the runtime pack lives in
  `skills/fluid-design/` (router-ordered `SKILL.md`, references with primacy headers); the
  generator and binary builder in `scripts/dev/`; the suites and fixtures in `tests/`; the four
  evaluation layers in `evals/`; `fluid-design-cli` publishes from the root `package.json`.
  `install.sh` installs the skill into agent skill folders; the binary installers are
  `install-cli.sh` and `install-cli.ps1`. The README doubles as the npm page, and `docs/` holds the
  installation guide, the by-hand usage guide and task recipes.

### Fixed
- Safari's resize cost (non-inherited unit mirrors and registered intermediates), the documented
  browser floor per stack, bracket values in Tailwind utilities, `cn` accepting only classes that
  compile, and `generate --watch` on editors that replace the file.

[Unreleased]: https://github.com/gabros20/fluid-design-skill/compare/v3.2.0...HEAD
[3.2.0]: https://github.com/gabros20/fluid-design-skill/compare/v3.1.1...v3.2.0
[3.1.1]: https://github.com/gabros20/fluid-design-skill/compare/v3.1.0...v3.1.1
[3.1.0]: https://github.com/gabros20/fluid-design-skill/compare/v3.0.0...v3.1.0
[3.0.0]: https://github.com/gabros20/fluid-design-skill/compare/v2.1.1...v3.0.0
[2.1.1]: https://github.com/gabros20/fluid-design-skill/compare/v2.1.0...v2.1.1
[2.1.0]: https://github.com/gabros20/fluid-design-skill/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/gabros20/fluid-design-skill/releases/tag/v2.0.0
