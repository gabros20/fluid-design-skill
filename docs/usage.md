# Usage

The by-hand guide to fluid-design 3, for people. Agents follow the skill's own router
([`SKILL.md`](../skills/fluid-design/SKILL.md)); every section here links to the reference that holds
the detail.

1. [Set up](#1-set-up)
2. [Enter the design's sizes](#2-enter-the-designs-sizes)
3. [Use the tokens](#3-use-the-tokens)
4. [One-screen sections](#4-one-screen-sections)
5. [Look at the numbers](#5-look-at-the-numbers)
6. [Change the setup](#6-change-the-setup)
7. [Check, verify, CI](#7-check-verify-ci)
8. [Browser support](#8-browser-support)

## 1. Set up

```bash
npx fluid-design-cli@3 init
```

`init` reads `package.json` to pick the framework (`next`, `astro`, else `html`) and the styling
(Tailwind 4 → `tailwind`, `sass` → `scss`, `*.module.css` files → `modules`, else `css`). On a
terminal it asks for the desktop frame, the phone frame and the mode; `--yes` takes the defaults
(1680×1050, 390, frame mode). It writes `fluid.config.json` with ten starter tokens, generates the
output folder (`src/styles/fluid` when there is a `src/`), adds a `fluid` script to `package.json`,
and prints the one import to add. Every flag: `fluid init --help`.

Then wire it once per stack: [HTML](../skills/fluid-design/references/stack-html.md),
[Astro](../skills/fluid-design/references/stack-astro.md),
[Next.js](../skills/fluid-design/references/stack-next.md).

Which mode: `frame` for a site drawn on a fixed frame (the usual case), `range` for a classic fluid
type scale, `static` for a component system that should not follow the window
([modes.md](../skills/fluid-design/references/modes.md)).

## 2. Enter the design's sizes

Replace the starter tokens with the sizes the designer used, as drawn (desktop/phone px):

```bash
npx fluid-design-cli@3 add text-hero 120/48 --role display
npx fluid-design-cli@3 add text-body 18/16
npx fluid-design-cli@3 add space-section 160/72
```

A project with DTCG token files keeps its sizes there instead: `fluid init` finds
`tokens/*.tokens.json` files that hold fluid tokens and makes them the source, and `fluid add`
writes into them (`$value` the desktop size, `$extensions.fluid.phone` the phone size). A project
whose own script already writes `clamp()` sizes from those files moves them onto fluid-design
without a visual change ([migration.md](../skills/fluid-design/references/migration.md) §5,
[tokens.md](../skills/fluid-design/references/tokens.md) §4). Reading the
frame and sizes off Figma: [frame.md](../skills/fluid-design/references/frame.md).

## 3. Use the tokens

```css
h1 { font-size: var(--text-hero); }
.section { padding-block: var(--space-section); }
.icon { width: calc(24 * var(--fluid-k)); }   /* a drawn number that is not a token */
```

| Styling | Write |
|---|---|
| CSS, scoped styles, CSS Modules | `var(--text-hero)` |
| Sass | `@use '../styles/fluid';` then `fluid.token(text-hero)`, `fluid.k(24)`, `@include fluid.desktop { … }` |
| Tailwind 4 | `text-hero`, `py-section`, `px-fluid-gutter`, `fluid-desktop:grid-cols-3` |

Details and traps per styling: [styling.md](../skills/fluid-design/references/styling.md).

## 4. One-screen sections

`data-fluid-fit` on a hero or a pinned scene's stage makes everything inside it fit the window's
height as well as its width, on desktop. Give the section `min-height: var(--fluid-screen)` (Tailwind
`min-h-fluid-screen`), and it is exactly one screen on any window shape.
[fit.md](../skills/fluid-design/references/fit.md) also covers svh/lvh/dvh, iOS, and sticky pins.

## 5. Look at the numbers

```bash
npx fluid-design-cli@3 explain 1420x888           # a 14" laptop
npx fluid-design-cli@3 explain 1440x760 --fit     # inside a one-screen section
npx fluid-design-cli@3 explain 1680x1050 --zoom 1.25
npx fluid-design-cli@3 explain 390x844 --font 20  # a reader with a larger default font
```

Every token in px and as a percentage of its drawn size, as the browser computes it.

## 6. Change the setup

Everything is in `fluid.config.json`; edit it and run `fluid generate` (or `fluid generate --watch`
while designing). Fields and defaults: [config.md](../skills/fluid-design/references/config.md); the
schema gives editor completion through `$schema`. Common changes:

- Where sizes stop growing: `"growUntil": "frame"` (default), `1920`, or `"none"`.
- A tablet frame: `"tablet": { "width": 834, "from": 640 }`, and a third size on tokens that differ.
- How much type shrinks below the frame: `roles` damping.
- Browser-zoom compensation: `"zoom": true`, plus the head file for your framework
  ([accessibility.md](../skills/fluid-design/references/accessibility.md)).

Never edit the generated folder: `fluid generate` refuses to overwrite a hand-edited file.

## 7. Check, verify, CI

```bash
npm run fluid -- check                       # config, generated files current, audit errors
npm run fluid -- audit src                   # every finding, with its reason and fix
npm run fluid -- verify http://localhost:4321/
```

Put `npm run fluid -- check` in CI. `verify` needs Playwright and compares Chromium, Firefox and
WebKit against the model ([verification.md](../skills/fluid-design/references/verification.md)).

## 8. Browser support

`fluid.css` reaches every browser in use: browsers from 2015 get the drawn sizes per band, browsers
from 2020 the fluid sizes, and `svh` and the height arm where supported. Nothing collapses. Your own
CSS is held to the same rules by `fluid audit`. Tailwind 4 itself targets Safari 16.4, Chrome 111 and
Firefox 128; for an audience on older devices prefer CSS, Sass or CSS Modules
([fallbacks.md](../skills/fluid-design/references/fallbacks.md)).
