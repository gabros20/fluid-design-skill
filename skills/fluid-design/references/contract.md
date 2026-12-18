# Contract: everything fluid-design defines

Purpose: The complete list of what fluid-design 3 puts into a project: custom properties, the attribute, the class, the generated files and their exports, and the CLI with its exit codes. Anything not listed here does not exist.
Read when: Looking up an exact name, writing code that another tool (a motion layer, a CMS theme, CI) depends on, or checking whether a name from memory or from v2 is real.
Skip when: You need how or why to use something; the other references explain that.
Inputs: None.
Produces: Exact names.

## Contents

- [1. Custom properties](#1-custom-properties)
- [2. Attribute and class](#2-attribute-and-class)
- [3. Generated files](#3-generated-files)
- [4. fluid.js](#4-fluidjs)
- [5. CLI](#5-cli)
- [6. What other skills may rely on](#6-what-other-skills-may-rely-on)

## 1. Custom properties

| Property | Registered | Value |
|---|---|---|
| `--<prefix><token>` | `<length>`, inherits | one per token in the config (`--text-body`; with Tailwind `--fluid-text-body`) |
| `--fluid-k` | `<length>`, inherits | one drawn px at the current scale |
| `--fluid-gutter` | `<length>`, inherits | `page.gutter` at the current scale |
| `--fluid-screen` | no (it follows the height) | `100vh` base; `100svh` where supported; the frame height × k on desktop; one screen inside `[data-fluid-fit]` |
| `--fluid-page-max` | no | the width the page container stops at, in rem: `growUntil` in frame mode (`none` when it never stops), the frame width in range and static mode |
| `--fluid-zoom` | no | written by the zoom runtime (1 = unzoomed); read by type tokens only when `zoom` is on |
| `--fluid-build` | no | `"<version>+<config hash>"`: which config the served stylesheet came from |

Reserved: every other `--fluid-*` name. `fluid audit` reports an unknown one (`unknown-fluid-prop`)
and the v2 units (`--fluid`, `--fluid-display`, `--fluid-copy`, `--fluid-ui`, `--fluid-chrome`,
`--fluid-z`, `--fluid-space`, `--fluid-text-*`; rule `v2-unit`).

## 2. Attribute and class

| Name | Effect |
|---|---|
| `[data-fluid-fit]` | inside it, on the desktop band, every token also fits the window height, and `--fluid-screen` is one screen ([fit.md](fit.md)) |
| `.fluid-page` | `box-sizing: border-box; width: 100%; max-width: var(--fluid-page-max); margin-left/right: auto; padding-left/right: var(--fluid-gutter)` |

`fluid.css` writes nothing else: no reset, no `html`/`body` rule, no `overflow`, `transform`,
`translate`, `scale`, `opacity` or `will-change` anywhere.

## 3. Generated files

In `output.dir`, each stamped `GENERATED from fluid.config.json`; `fluid generate` refuses to
overwrite a file without the stamp unless `--force`, and removes its own files that a setting no
longer produces.

| File | When | What |
|---|---|---|
| `fluid.css` | always | the tokens, the fallback layers, the height arm, `.fluid-page` |
| `fluid.js`, `fluid.d.ts` | always | §4 |
| `README.md` | always | how this project uses it, and the token table |
| `_index.scss` | `styling: scss` | `token()`, `k()`, mixins `phone`, `desktop` (+ `phone-only`, `tablet`) |
| `tailwind.css` | `styling: tailwind` | `@import "./fluid.css"`, `@theme inline`, `@custom-variant fluid-phone`, `fluid-desktop` (+ `fluid-phone-only`, `fluid-tablet`) |
| `zoom.js`, `zoom.d.ts` | `zoom: true` | `installFluidZoom()`, `FLUID_ZOOM_INLINE`, `FLUID_ZOOM_SHA256` |
| `zoom.classic.js` | `zoom: true`, framework `html` | the same as a classic script |
| `FluidHead.astro` | `zoom: true`, framework `astro` | the inline head script, adds its CSP hash |
| `FluidHead.tsx` | `zoom: true`, framework `next` | `FluidHead({ nonce })`, a server component |

The config's fields, types and defaults are in [config.md](config.md) (generated from the same source
as the validator), and `assets/fluid.config.schema.json` is its JSON Schema.

## 4. fluid.js

| Export | Type |
|---|---|
| `MODE` | `'frame' \| 'range' \| 'static'` |
| `FRAME`, `PHONE`, `TABLET` | `{ width, height }`, `{ width }`, `{ width, from } \| null` |
| `DESKTOP_FROM`, `DESKTOP_QUERY`, `PHONE_QUERY` | number, media query strings |
| `TOKENS` | the token names |
| `px(name, el?)` | a token (or `gutter`, `screen`, `k`) in px where `el` is; throws on an unknown name |
| `k(n, el?)` | `n` drawn px in px at the current scale |

## 5. CLI

`fluid` (npm `fluid-design-cli`, or `bin/fluid` in the skill folder). Every command finds the nearest
`fluid.config.json` upwards, or takes `--config <file>`. `fluid <command> --help` prints its usage.

| Command | Exit 1 when |
|---|---|
| `init [flags]` | never (exit 2 when a config exists, without `--force`) |
| `add <name> <d>[/<p>[/<t>]] [--role] [--force]` | never (exit 2 when the token exists, without `--force`, or the input is invalid) |
| `generate [--check] [--watch] [--dry] [--force]` | `--check` and the output is out of date |
| `check [--verbose]` | the output is stale or the audit has errors |
| `explain <W>x<H> [--zoom] [--font] [--fit] [--json]` | never |
| `audit [dir] [--json]` | the audit has errors |
| `verify <url> [--engines] [--checks] [--json]` | a check fails |
| `migrate [--write]` | never; prints what it would do without `--write` |

Exit 2 is a usage or config error: an invalid config, an unknown flag value, a missing argument.
Config errors name the field and suggest the nearest valid name.

The files the CLI writes besides its output folder: `init` writes `fluid.config.json` and adds a
`fluid` script to `package.json`; `add` writes the token into the DTCG source when the config has
one, else into the config; `migrate --write` rewrites the config (a v2 project) or the DTCG sources'
min/max tokens (a v3 project). DTCG edits change only the edited tokens' lines.

## 6. What other skills may rely on

The scroll-animation pack and other motion code may rely on exactly this:

- `[data-fluid-fit]` on a pin stage is safe: the stage keeps its own `100lvh` height and sticky
  position; fluid-design only sizes what is inside.
- No property a motion layer writes is ever set by `fluid.css` (§2).
- `DESKTOP_QUERY` and `k()` from `fluid.js` for breakpoints and distances.
- `--fluid-screen` for a height that matches one screen of content.
