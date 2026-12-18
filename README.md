# Fluid Design

**Size a website from its design frame, with CSS that holds in every browser.**

Your designer draws the page on a frame in Figma, say 1680×1050 for desktop and 390 wide for
phones. A normal build matches that frame and drifts everywhere else: too big on a 1420 laptop,
cut off on a short window, lost on a 2560 screen. `fluid-design` turns the sizes the designer
used (`120/48` for a headline: desktop/phone px) into CSS custom properties. On desktop the page is
a proportional copy of the frame, exact at its width. Type shrinks more gently than the layout, and
nothing grows past the frame. On phones each size moves around its drawn value. Browsers too old
for the maths get the drawn sizes per band instead of a collapsed page.

It ships three ways, all running the same `fluid` CLI: an **agent skill** (Claude Code, Codex,
Cursor and other Agent Skills clients), the npm package **`fluid-design-cli`**, and a
**standalone binary** for projects without Node. It writes for **HTML, Astro and Next.js**, styled
with **CSS, Sass, CSS Modules or Tailwind 4**.

[![npm](https://img.shields.io/npm/v/fluid-design-cli.svg)](https://www.npmjs.com/package/fluid-design-cli)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Visual guide:** [fluid-design-skill.vercel.app](https://fluid-design-skill.vercel.app) ·
**Source:** [github.com/gabros20/fluid-design-skill](https://github.com/gabros20/fluid-design-skill)

## Quick start

```bash
npx fluid-design-cli@3 init                                  # frame, phone, mode: asks, or --yes
npx fluid-design-cli@3 add text-hero 120/48 --role display   # one per size in the design
```

```css
h1       { font-size: var(--text-hero); }
.section { padding-block: var(--space-section); padding-inline: var(--fluid-gutter); }
.icon    { width: calc(24 * var(--fluid-k)); }   /* one drawn px, for a number that is not a token */
```

Then see what any window gets:

```text
$ npx fluid-design-cli@3 explain 1420x888
1420×888
band desktop · frame mode · one drawn px = 0.845px

token          role     drawn  px     % of drawn
text-hero      display  120    108.5  90%
text-body      copy     18     17.1   95%
space-section  space    160    135.2  85%
```

## How it works

- **Tokens.** Every size is a named token with its drawn desktop and phone value (and a tablet
  value if there is a tablet frame). `fluid add` writes one. A project with DTCG token files
  (`tokens/*.tokens.json`, a Figma variables or Tokens Studio export) keeps its sizes there:
  `fluid init` finds them, `fluid add` writes into them, and the project's own token script keeps
  colours and motion. One source, two generators that never define the same property.
- **Roles.** `space` follows the window exactly. `display` and `copy` shrink less below the frame,
  so headlines and body text stay readable on a 1280 laptop.
- **Modes.** `frame` (the default): the frame's proportions, exact at its width. `range`: a linear
  clamp between the phone and frame widths. `static`: rem values per band, for component systems.
  The token names stay the same, so you can switch modes without touching the CSS.
- **Where growth stops.** At the frame (`growUntil: "frame"`), at a set width (`1920`), or never.
- **The height arm.** `data-fluid-fit` on a hero or a pinned scene's stage makes everything inside
  it fit the window's height too, so a section drawn one screen tall stays one screen on a
  1440×760 window. The rest of the page follows the width only, so resizing the height, for example
  when iOS hides its toolbar, re-lays out nothing else.
- **Fallbacks.** `fluid.css` is layered: plain rem sizes, then the fluid sizes inside
  `@supports (width: min(1px, 1vw))`, then `svh` inside `@supports (height: 1svh)`. A browser
  without a feature keeps the layer before it. `fluid audit` holds your own CSS to the same rule.
- **Reader settings.** Sizes are in rem, so a larger default font size still applies. With
  `"zoom": true`, a small head script lets text grow with browser zoom (WCAG 1.4.4), under a strict
  CSP too.

The whole setup is `fluid.config.json`: the frames, the mode, the tokens, the output. Edit it,
run `fluid generate`, commit the generated folder.

## Install

| You are | Install | Then |
|---|---|---|
| **Using an agent** (Claude Code, Codex, Cursor…) | `npx skills add gabros20/fluid-design-skill`, or from a clone `./install.sh claude` (also `codex`, `agents`, `cursor`, `antigravity`, `opencode`, `grok`, `hermes`, `all`) | ask for what you want |
| **In a Node project** | nothing | `npx fluid-design-cli@3 init` |
| **Without Node** (Rails, Django, Laravel, Phoenix, Hugo, plain HTML) | `curl -fsSL https://raw.githubusercontent.com/gabros20/fluid-design-skill/main/install-cli.sh \| sh` (Windows: `irm https://raw.githubusercontent.com/gabros20/fluid-design-skill/main/install-cli.ps1 \| iex`) | `fluid init` |

The npm package needs Node 20 or newer. The binary installers check the download against the
release's `SHA256SUMS`. `fluid verify` drives real browsers through Playwright, so it needs Node;
the binary prints the `npx` command for it. Pinning, upgrades and removal:
[docs/installation.md](docs/installation.md).

With an agent, describe the outcome:

```text
Use $fluid-design to size this Astro site from our 1680x1050 Figma frame and 390 phone frame.
Use $fluid-design to make the hero exactly one screen on short laptop windows.
Use $fluid-design to find out why our sections collapse on old iPads and fix the fallbacks.
```

(`$fluid-design` is Codex's form; use `/fluid-design`, an `@` mention or plain words elsewhere.)

## Per stack

| | Import | Write |
|---|---|---|
| **HTML** | `<link rel="stylesheet" href="fluid/fluid.css">` | `var(--text-hero)` |
| **Astro** | `import '../styles/fluid/fluid.css'` in the layout; `<FluidHead />` first in `<head>` with zoom | `var()` in scoped styles; Sass: `@use '../styles/fluid'` then `fluid.token(text-hero)` |
| **Next.js** | `@import "../src/styles/fluid/tailwind.css"` after `@import "tailwindcss"`, or `fluid.css` in the root layout; `<FluidHead nonce={…} />` with zoom | Tailwind: `text-hero py-section px-fluid-gutter min-h-fluid-screen`, `fluid-desktop:grid-cols-3`; CSS Modules: `var(--fluid-text-hero)` (Tailwind projects get the `fluid-` prefix) |

`fluid init` detects the framework and styling from `package.json` and prints the import for your
project. Every stack is built and checked in Chromium, Firefox and WebKit by the test suite
(`tests/stacks/`).

## The CLI

| Command | Does |
|---|---|
| `fluid init` | write `fluid.config.json` and generate; adds a `fluid` script to `package.json` |
| `fluid add <name> <desktop>/<phone>` | add a token as drawn and regenerate |
| `fluid generate [--check] [--watch]` | write the output folder from the config |
| `fluid check` | config valid, generated files current, no audit errors: for CI |
| `fluid explain <W>x<H> [--fit] [--zoom 1.25] [--font 20]` | every token in px at a window |
| `fluid audit [dir]` | the source rules: fallbacks, viewport units, sticky pins, v2 leftovers |
| `fluid verify <url>` | Chromium, Firefox and WebKit against the model: build, fidelity, fit, font, fallback, perf |
| `fluid migrate [--write]` | convert a fluid-design 2 project |

Exit codes: 0 fine, 1 a check failed, 2 a usage or config error. `fluid <command> --help` for flags.

## Browser support and cost

Share of global page views without each feature (caniuse, December 2026): `min()`/`max()`/`clamp()`
0.35%, `svh` 1.5%, `@property` 3%. Each of those browsers gets the layer before, never a broken page.
Tailwind 4 needs Safari 16.4, Chrome 111 and Firefox 128 on its own; for an audience on older
devices, use the CSS, Sass or CSS Modules output.

Measured with `npm run bench` (median ms per resize step, Chromium / WebKit / Firefox, on a long
page): a width change costs 2.2 / 5.1 / 1.8 in frame mode against 0.7 / 3.0 / 0.9 for static rem.
A height change costs 0.07, because only `[data-fluid-fit]` sections read the height. Container
query units on every section cost three to five times as much and are not used.
[references/performance.md](skills/fluid-design/references/performance.md) has the full table.

## Works with scroll-animation

`fluid-design` sizes things; [scroll-animation](https://github.com/gabros20/scroll-animation-skill)
moves them. `fluid.css` never writes `transform`, `translate`, `scale`, `opacity`, `overflow` or
`will-change`. `data-fluid-fit` on a `motion-pin` stage fits the content to the screen while the
stage keeps its `100lvh` and sticky position. A pin, a rail and a marquee run in the test suite
with both packs loaded.

## Upgrading from 2.x

Version 3 replaces the single `--fluid` unit with named tokens, and makes the height opt-in per
section instead of page-wide. `npx fluid-design-cli@3 migrate` prints the new config and every
place that used a v2 unit; `--write` applies it. What changed and why:
[CHANGELOG.md](CHANGELOG.md) and
[references/migration.md](skills/fluid-design/references/migration.md).

## Documentation

- [Installation](docs/installation.md): every channel, pinning, upgrade, uninstall
- [Usage](docs/usage.md): the by-hand guide, from `fluid init` to CI
- [Recipes](docs/recipes.md): common tasks, with the prompt and the commands
- [All docs](docs/README.md), including the CLI internals and design records
- The method: [`skills/fluid-design/SKILL.md`](skills/fluid-design/SKILL.md) and its
  [`references/`](skills/fluid-design/references/)

## Contributing

[AGENTS.md](AGENTS.md) has the repository layout and invariants, [CONTRIBUTING.md](CONTRIBUTING.md)
the validation commands and the release flow, and [evals/README.md](evals/README.md) the
activation, traversal, output and compression fixtures.

```text
skills/fluid-design/   the runtime pack: SKILL.md, references/, assets/, bin/fluid, scripts/
scripts/               the skill-family gate (check-sync) and scripts/dev/ (generator, binary build)
tests/                 unit, compile, browser, stack fixtures, bench
evals/  docs/          the agent evaluations; the docs
site/  remotion/       the visual guide and its video
```

## License

[MIT](LICENSE) · Tamás Gábor ([@gabros20](https://github.com/gabros20)).
