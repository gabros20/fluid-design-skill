# Stack: Astro

Purpose: Wiring fluid-design into an Astro 7 site: the global import, the zoom head component under Astro's CSP, scoped styles, Sass, CSS Modules and Tailwind 4.
Read when: The project is Astro (`astro` in package.json, `astro.config.*`).
Skip when: The project is plain HTML ([stack-html.md](stack-html.md)) or Next.js ([stack-next.md](stack-next.md)).
Inputs: The base layout every page uses, the styling, whether `security.csp` is on.
Produces: The tokens available in every page and component, the head script in place, and a build that keeps the fallbacks.

## Contents

- [1. Generate](#1-generate)
- [2. The layout](#2-the-layout)
- [3. Styling in Astro](#3-styling-in-astro)
- [4. View transitions and islands](#4-view-transitions-and-islands)
- [5. Checked](#5-checked)

## 1. Generate

```bash
npx fluid-design-cli@3 init                    # detects astro; output in src/styles/fluid
npx fluid-design-cli@3 init --styling scss --zoom
```

## 2. The layout

Import `fluid.css` in the layout every page uses, before other stylesheets, and render the head
component first in `<head>` when zoom is on:

```astro
---
// src/layouts/Base.astro
import '../styles/fluid/fluid.css'
import FluidHead from '../styles/fluid/FluidHead.astro'
---
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <FluidHead />
    <title>…</title>
  </head>
  <body><slot /></body>
</html>
```

`FluidHead.astro` renders an `is:inline` script (it must run before the first paint, so it is not
bundled) and calls `Astro.csp?.insertScriptHash()` with its hash, so it passes when
`security: { csp: true }` is set in `astro.config.mjs`.

## 3. Styling in Astro

**Scoped `<style>`**: reads the custom properties as is; Astro's scoping adds an attribute to the
selector, never to the value.

```astro
<style>
  h1 { font-size: var(--text-display); }
  .hero { min-height: var(--fluid-screen); }
</style>
```

**Sass** (`npm i -D sass`): `<style lang="scss">` uses the generated helpers through the output folder.
Write the folder, not `fluid/fluid`: Vite resolves that to `fluid.css` before the Sass partial.

```astro
<style lang="scss">
  @use '../styles/fluid';
  h1 { font-size: fluid.token(text-display); }
  .cards { @include fluid.desktop { grid-template-columns: repeat(3, 1fr); } }
</style>
```

**CSS Modules**: `import styles from './Card.module.css'` in the frontmatter, `class={styles.card}`;
the module reads `var(--space-card)` like any CSS.

**Tailwind 4** (`npx astro add tailwind`, which adds `@tailwindcss/vite`): generate with
`--styling tailwind`, then in the global stylesheet:

```css
@import "tailwindcss";
@import "./fluid/tailwind.css";   /* it imports fluid.css itself */
```

and import that stylesheet in the layout instead of `fluid.css`. Utilities and variants are in
[styling.md](styling.md) §4.

If you switch Vite's CSS pipeline (Lightning CSS as `css.transformer`, a newer `build.cssTarget`),
run `fluid verify <url> --checks fallback` on the build: a transformer targeting only new browsers
may drop declarations it considers redundant.

## 4. View transitions and islands

- `fluid.css` is global and identical on every page, so `<ClientRouter />` and cross-document view
  transitions keep it across navigations; nothing reruns.
- The zoom script installs once per document; with `<ClientRouter />`, render `<FluidHead />` in the
  layout's head as usual, and Astro keeps its result (an adopted stylesheet on the document).
- Islands (React, Svelte, Vue) read the same custom properties; nothing is passed as props.

## 5. Checked

The repository's `tests/stacks/astro` is this wiring with Astro 7.5, Sass and a CSS Module, and
`security.csp` on. It builds, ships every fallback layer (`@supports` guards, `@property`, the
`100vh` base), lists the zoom hash in the CSP meta with no violation, and passes `fluid verify` in
Chromium, Firefox and WebKit.
