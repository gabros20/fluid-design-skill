# Stack: plain HTML, static sites and Vite

Purpose: Wiring fluid-design into a site with no framework: hand-written HTML, a static-site generator, or a Vite (vanilla) project.
Read when: `fluid init` detected `framework: html`, or the site is HTML files, Eleventy, Hugo, Jekyll, or Vite without Astro or Next.
Skip when: The project is Astro ([stack-astro.md](stack-astro.md)) or Next.js ([stack-next.md](stack-next.md)).
Inputs: Where the HTML's `<head>` is written (a layout, an include, a template), and how CSS reaches the page.
Produces: `fluid.css` loaded on every page, the zoom script first in `<head>` when on, and the styling of choice reading the tokens.

## Contents

- [1. Generate](#1-generate)
- [2. Load it](#2-load-it)
- [3. Use the tokens](#3-use-the-tokens)
- [4. Checked](#4-checked)

## 1. Generate

```bash
npx fluid-design-cli@3 init --framework html --out fluid          # files served from /fluid/
npx fluid-design-cli@3 init --framework html --out src/styles/fluid  # Vite: imported from main.js
```

Put the output where the site serves or bundles static files: a folder copied as is (`public/`,
`static/`, the site root) for a no-build site, under `src/` for Vite.

## 2. Load it

In the shared `<head>` (a layout, partial or include), in this order:

```html
<meta name="viewport" content="width=device-width, initial-scale=1">
<script src="/fluid/zoom.classic.js"></script>            <!-- only with "zoom": true -->
<link rel="stylesheet" href="/fluid/fluid.css">
<link rel="stylesheet" href="/styles.css">                <!-- your CSS, after -->
```

- `fluid.css` before your own CSS, so your rules can read the tokens and override the page container.
- The zoom script is a classic script, not `type="module"`: a module runs after the first paint, so a
  page opened zoomed would jump. Under a hash-based CSP, add the `'sha256-…'` printed in the file's
  header to `script-src`, and inline the file's last line instead of loading it.
- With Vite, import the CSS from the entry (`import './styles/fluid/fluid.css'` in `main.js`) and keep
  the zoom script in `index.html` as a classic `<script>`; Vite copies it when it lives under `public/`.

## 3. Use the tokens

Plain CSS reads the custom properties directly, and the bands use the same widths as `fluid.css`:

```css
h1 { font-size: var(--text-display); line-height: 1.05; }
.card { padding: var(--space-card); border-radius: calc(12 * var(--fluid-k)); }
@media (min-width: 1024px) { .cards { grid-template-columns: repeat(3, 1fr); } }
```

`fluid.js` (an ES module) gives scripts the band query and `px()`/`k()`
([tokens.md](tokens.md) §5). For Sass or Tailwind in a plain site, see [styling.md](styling.md).

## 4. Checked

The repository's `tests/stacks/html` is this wiring, with a tablet frame and zoom on: `fluid check`
passes, the shipped CSS keeps every fallback layer, `fluid verify` passes in Chromium, Firefox and
WebKit, and the zoom script is the first blocking script with no CSP violation.
