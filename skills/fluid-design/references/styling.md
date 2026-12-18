# Styling: CSS, Sass, CSS Modules, Tailwind 4

Purpose: How each styling reads the same tokens: plain custom properties, the generated Sass helpers, CSS Modules, and the Tailwind 4 theme and variants, with the traps of each.
Read when: Choosing `output.styling`, writing component styles in any of them, mixing two (Tailwind plus modules), or moving a project from one to another.
Skip when: The framework wiring is the question ([stack-html.md](stack-html.md), [stack-astro.md](stack-astro.md), [stack-next.md](stack-next.md)).
Inputs: The project's styling, the generated folder.
Produces: Component styles that read tokens, band queries at the generated widths, no restated sizes.

## Contents

- [1. Choosing](#1-choosing)
- [2. CSS and CSS Modules](#2-css-and-css-modules)
- [3. Sass](#3-sass)
- [4. Tailwind 4](#4-tailwind-4)
- [5. CSS-in-JS and others](#5-css-in-js-and-others)

## 1. Choosing

Every styling reads the same custom properties from `fluid.css`, so styles can be mixed on one page.
`output.styling` only adds helpers:

| `styling` | Adds | Pick it when |
|---|---|---|
| `css` | nothing | plain CSS, scoped `<style>` (Astro, Vue, Svelte), any CSS-in-JS |
| `modules` | nothing (the README says how) | `*.module.css`; same output as `css` |
| `scss` | `_index.scss`: `token()` with a compile-time check, `k()`, band mixins | Sass anywhere, including `*.module.scss` |
| `tailwind` | `tailwind.css`: theme variables and band variants; prefix `fluid-` | Tailwind 4 |

Browser floor: `css`, `modules` and `scss` follow every rule in [fallbacks.md](fallbacks.md) and reach
browsers from 2015 with the static layer. Tailwind 4 targets Safari 16.4, Chrome 111 and Firefox 128.

## 2. CSS and CSS Modules

```css
.title { font-size: var(--text-display); }
.card  { padding: var(--space-card); border-radius: calc(12 * var(--fluid-k)); }
@media (min-width: 1024px) { .grid { grid-template-columns: repeat(3, 1fr); } }
```

- Band queries are written by hand with the numbers from the generated README (`desktopFrom`, and the
  tablet `from` when there is one). Use exactly those widths, never a nearby one.
- CSS Modules hash class names, never custom properties, so a module reads the tokens as is. Import
  `fluid.css` once, globally, never from a module.
- Read a token where the element is: inside `[data-fluid-fit]`, the same `var()` gives the fitted value.

## 3. Sass

```scss
@use '../styles/fluid';             // the output folder: Sass loads its _index.scss

.title { font-size: fluid.token(text-display); }      // var(--text-display); a typo fails the build
.card  { margin-top: fluid.k(12); }                   // calc(12 * var(--fluid-k))
.grid  { @include fluid.desktop { grid-template-columns: repeat(3, 1fr); } }
```

- `@use` the folder. `@use '…/fluid/fluid'` resolves to `fluid.css` under Vite (Astro 7.5) and
  Turbopack (Next 16.5), not to the partial, and the build fails with "Undefined function".
- `token()` also takes the system names `gutter`, `screen` and `k`.
- Mixins: `phone`, `desktop`, and with a tablet frame `phone-only` and `tablet`.
- `k()` refuses a unit (`fluid.k(12px)` is a compile error): the number is drawn px.
- The helpers write no CSS; `fluid.css` is still imported once, globally.
- Never do maths on a token in Sass (`fluid.token(space-gap) * 2`): it is a `var()` string. Use
  `calc(2 * #{fluid.token(space-gap)})`.

## 4. Tailwind 4

```css
@import "tailwindcss";
@import "./fluid/tailwind.css";    /* imports fluid.css */
```

`tailwind.css` maps the tokens into the theme with `@theme inline`, so each utility writes the `var()`
and resolves where the element is (inside `[data-fluid-fit]` too):

| Token | Theme variable | Utilities |
|---|---|---|
| `text-display` (type) | `--text-display` | `text-display` |
| `space-section` (layout) | `--spacing-section` | `p-section`, `py-section`, `gap-section`, `mt-section`, `w-section` … |
| `--fluid-gutter` | `--spacing-fluid-gutter` | `px-fluid-gutter` |
| `--fluid-screen` | `--spacing-fluid-screen` | `min-h-fluid-screen`, `h-fluid-screen` |

The prefix: theme names drop a leading `text-`/`space-`, and the custom properties carry `fluid-`
(`--fluid-text-display`), so they never collide with Tailwind's own variables.

Variants at the generated widths: `fluid-phone:`, `fluid-desktop:`, and with a tablet frame
`fluid-phone-only:` and `fluid-tablet:`.

Traps:

- **Tailwind orders utilities itself.** Two utilities for one property (`min-h-screen
  min-h-fluid-screen`) do not cascade in class order. Write one; `--fluid-screen` already holds a safe
  value in every browser.
- **Breakpoints**: Tailwind's `sm`/`md`/`lg` (640/768/1024) are a different set. Use `fluid-desktop:`
  for anything that changes with the design's bands.
- **Name clashes**: a token named after a Tailwind default (`text-xl`, `space-4`) replaces it. Name
  tokens by purpose.
- **Line height**: add `--text-display--line-height: 1.05;` in your own `@theme` to pair one with a size.
- **Never arbitrary values for drawn sizes** (`text-[64px]`): use a token, or `[calc(12*var(--fluid-k))]`.

## 5. CSS-in-JS and others

Anything that writes CSS reads the custom properties: StyleX (`fontSize: 'var(--text-body)'` in
`stylex.create`), vanilla-extract, Emotion, styled-components, Panda, UnoCSS. Use `output.styling: "css"`.
Do not copy values into a JS theme: the values depend on the window, only the browser knows them.
