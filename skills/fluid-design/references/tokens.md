# Tokens: naming, roles, one-off numbers, DTCG

Purpose: How tokens are named and used, the system properties next to them, one-off drawn numbers, reading sizes in JavaScript, and DTCG design-token files as the source.
Read when: Adding or naming sizes, writing a component's CSS, a number is not a token, GSAP or canvas code needs a size in px, or the design tokens come from Figma variables or Tokens Studio.
Skip when: Reading the frame values off the design ([frame.md](frame.md)), or the styling's own syntax ([styling.md](styling.md)).
Inputs: The design's sizes, the component being written.
Produces: Tokens in the config, and CSS or JS that reads them correctly.

## Contents

- [1. Names and roles](#1-names-and-roles)
- [2. What fluid-design writes next to the tokens](#2-what-fluid-design-writes-next-to-the-tokens)
- [3. Using tokens in CSS](#3-using-tokens-in-css)
- [4. DTCG files as the source](#4-dtcg-files-as-the-source)
- [5. Sizes in JavaScript](#5-sizes-in-javascript)

## 1. Names and roles

A token name is lower-case words joined by `-`: `text-hero`, `space-section`, `media-card`. It
becomes `--<prefix><name>` (`--text-hero`; with Tailwind's `fluid-` prefix, `--fluid-text-hero`).
Names starting `fluid-` are reserved.

| Role | Damping (desktop / phone) | For |
|---|---|---|
| `display` | 0.62 / 0.85 | headlines and large lettering |
| `copy` | 0.33 / 0.6 | body text, labels, buttons, captions |
| `space` | 1 / 1 | padding, gaps, widths, heights: anything that is layout |
| your own | set in `roles` | a size that needs its own damping |

A name starting `text-`, `type-` or `font-`, or a `display` or `copy` role, makes a **type** token: it
follows browser zoom when `zoom` is on, and Tailwind maps it to a font-size utility. Everything else
is layout.

Name by purpose, not by size (`text-lead`, not `text-22`): the value differs per band and may be
retuned. Keep the set small, one token per size the designer actually repeats; ten to twenty is
typical for a site.

## 2. What fluid-design writes next to the tokens

| Property | Is | Use it for |
|---|---|---|
| `--fluid-k` | one drawn px at the current scale | a drawn number that is not a token: `calc(12 * var(--fluid-k))` |
| `--fluid-gutter` | the page's side padding (`page.gutter`) | edges that line up with the container |
| `--fluid-screen` | the frame's height at the current scale; inside `[data-fluid-fit]` one screen | `min-height` of a one-screen section ([fit.md](fit.md)) |
| `--fluid-page-max` | the width the page stops at | a full-bleed child's inner width |
| `--fluid-build` | the version and config hash | `fluid verify` checks the served stylesheet is current |
| `.fluid-page` | width 100%, max-width `--fluid-page-max`, centred, gutter padding | the page container, one per page section |

`calc()` multiplies a length by a plain number only. `calc(12 * var(--fluid-k))` works;
`calc(12px * var(--fluid-k))` is invalid and the browser drops the whole declaration
(`fluid audit` rule `length-times-length`).

## 3. Using tokens in CSS

```css
.hero h1  { font-size: var(--text-hero); line-height: 1.05; letter-spacing: -0.02em; }
.card     { padding: var(--space-card); border-radius: calc(16 * var(--fluid-k)); }
.section  { padding-block: var(--space-section); }
.grid     { gap: var(--space-gap); }
.icon     { width: calc(24 * var(--fluid-k)); aspect-ratio: 1; }
```

- Line height unitless and letter spacing in `em`, so both follow the font size.
- Borders and hairlines in px (1px stays 1px).
- Never restate a token's value in px or rem next to it: that is a second source of truth that
  drifts, and `fluid audit` reports raw font sizes.
- A component that needs another size in one band overrides with a media query at the same band
  widths (`@media (min-width: 1024px)`, or the styling's mixin or variant), never with its own
  breakpoint.
- Tokens are inherited custom properties: an element can read them anywhere. Do not redeclare a token
  inside a component to change it there; add a token.

## 4. DTCG files as the source

A project that keeps its design tokens in DTCG files (a `tokens/` folder, a Figma variables export,
Tokens Studio, Style Dictionary 4) keeps its sizes there too: one source for colour, type, space
and motion, with fluid-design generating the sizes and the project's own script the rest. Mark each
fluid size with `$extensions.fluid`; `$value` is the desktop size, `phone` (and `tablet`) the others:

```json
{
  "step": {
    "$type": "dimension",
    "3": { "$value": { "value": 8.25, "unit": "rem" }, "$extensions": { "fluid": { "phone": { "value": 3.25, "unit": "rem" }, "role": "display" } } }
  },
  "space": {
    "$type": "dimension",
    "4": { "$value": { "value": 1, "unit": "rem" } },
    "section": { "$value": "128px", "$extensions": { "fluid": { "phone": "48px", "tablet": "96px" } } }
  }
}
```

```json
"source": ["tokens/primitives.tokens.json"]
```

- **Names.** The token's path joined with `-`: `step.3` is `--step-3`, `space.section` is
  `--space-section`. Name tokens however the project does; fluid-design does not rename them.
- **Values.** `px`, `rem` (against `rootFontSize`), plain numbers and the DTCG 2025 object form;
  `$type` may come from a group. The role defaults to `copy` for paths starting `text`, `font`,
  `type`, `step`, `fs` or `size`, else `space`; set `role` for headings (`display`).
- **Ownership.** Tokens without `$extensions.fluid` (colours, fixed spacing, radii, durations) are
  not read, so the whole token file can be the source. The project's own token script must skip the
  tokens that carry `$extensions.fluid`, or both would define them.
- **Setup.** `fluid init` finds `*.tokens.json` files that hold fluid tokens in `tokens/`,
  `src/tokens/` or `design-tokens/` and uses them, with no sizes in the config. `fluid add` then
  writes into the file (the one holding that name, else the first source), in the file's own units
  and layout, changing only that token's lines. `fluid generate --watch` regenerates on a save.
- **A name in both** the file and the config's `tokens` is an error.

**The min/max shape.** A hand-written token script often writes a fluid size as the ends of a
`clamp()`: `"$extensions": { "fluid": { "min": …, "max": … } }`. That is the same two points (min at
the phone width, max at the frame width), so fluid-design reads it as phone = min, desktop = max and
ignores `$value`. With `phone.width` and `frame.width` set to the script's two viewport widths and
`range` mode, the generated `clamp()` is the script's, character for character. `fluid check` notes
the shape and `fluid migrate --write` rewrites it to `$value` + `phone` without changing the CSS.
`minVw` / `maxVw` in a token must equal the config's widths: the config owns them.

## 5. Sizes in JavaScript

`fluid.js` (with `fluid.d.ts`) gives code a number when CSS cannot be used:

```js
import { px, k, DESKTOP_QUERY, FRAME } from './styles/fluid/fluid.js'

gsap.to('.strip', { x: () => -k(640), scrollTrigger: { invalidateOnRefresh: true } })
const gap = px('space-gap')                 // the token in px at the root
const inStage = px('text-hero', stageEl)    // where stageEl is: the fit value inside [data-fluid-fit]
const desktop = matchMedia(DESKTOP_QUERY)
```

`px()` reads the computed value (tokens are registered lengths, so the browser already has px) and
falls back to measuring a probe where `@property` is missing. Read sizes in functions that rerun on
refresh or resize, never once at load. Prefer animating `transform` and `opacity` with distances from
`k()` over animating a token-driven property ([performance.md](performance.md) §3).
