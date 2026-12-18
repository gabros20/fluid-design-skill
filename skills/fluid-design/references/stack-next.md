# Stack: Next.js

Purpose: Wiring fluid-design into a Next.js 16 App Router project: the global import, FluidHead in the root layout with a CSP nonce, Tailwind 4, CSS Modules and Sass, and the Pages Router.
Read when: The project is Next.js (`next` in package.json).
Skip when: The project is plain HTML ([stack-html.md](stack-html.md)) or Astro ([stack-astro.md](stack-astro.md)).
Inputs: `app/layout.tsx` (or `pages/_document.tsx`), the styling, the CSP setup if any.
Produces: The tokens on every route, the head script before first paint, and a build that keeps the fallbacks.

## Contents

- [1. Generate](#1-generate)
- [2. The root layout](#2-the-root-layout)
- [3. Styling in Next](#3-styling-in-next)
- [4. CSP and the Pages Router](#4-csp-and-the-pages-router)
- [5. Checked](#5-checked)

## 1. Generate

```bash
npx fluid-design-cli@3 init                       # detects next and tailwind; output in src/styles/fluid or styles/fluid
npx fluid-design-cli@3 init --styling modules --zoom
```

With `--styling tailwind`, `init` sets `output.prefix` to `fluid-`, so the custom properties
(`--fluid-text-body`) never collide with Tailwind's own theme variables (`--text-*`).

## 2. The root layout

```tsx
// app/layout.tsx
import './globals.css'
import { FluidHead } from '../src/styles/fluid/FluidHead'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <FluidHead />
      </head>
      <body>{children}</body>
    </html>
  )
}
```

- Without Tailwind, import `fluid.css` itself here (`import '../src/styles/fluid/fluid.css'`) before
  `globals.css`.
- `FluidHead` is a server component that renders an inline script. React hoists its own async chunks
  above it; it is still the first blocking script, so it runs before the first paint.
- No `'use client'` anywhere: the tokens are CSS, and `fluid.js` reads them in client components
  without a provider.

## 3. Styling in Next

**Tailwind 4** (`@tailwindcss/postcss` in `postcss.config.mjs`), in `app/globals.css`:

```css
@import "tailwindcss";
@import "../src/styles/fluid/tailwind.css";   /* imports fluid.css */
```

```tsx
<section data-fluid-fit className="grid min-h-fluid-screen content-center gap-gap">
  <h1 className="text-display">…</h1>
</section>
```

Theme names, variants and traps are in [styling.md](styling.md) §4.

**CSS Modules**: `*.module.css` reads the custom properties as is
(`padding: var(--fluid-space-card)`). Never import `fluid.css` from a module: modules are per route,
and the tokens must load once, globally.

**Sass** (`npm i -D sass`): Next 16 declares `sass@^1.3.0` as its peer, so install Dart Sass 1
(1.109 at the time of writing; Sass 2 needs `--legacy-peer-deps`). Generate with `--styling scss`
and `@use` the output folder: `@use '../styles/fluid';` then `fluid.token(text-body)`. Turbopack, like
Vite, resolves `fluid/fluid` to `fluid.css` first; the folder resolves to the partial (checked with
Next 16.5.3, Turbopack and Sass 1.109).

## 4. CSP and the Pages Router

- **Nonce CSP**: the proxy (`proxy.ts`, Next 16's name for middleware) sets `x-nonce`; pass it on:

  ```tsx
  import { headers } from 'next/headers'
  const nonce = (await headers()).get('x-nonce') ?? undefined
  // …
  <head><FluidHead nonce={nonce} /></head>
  ```

  A nonce needs dynamic rendering. For static pages use a hash CSP instead: allow
  `FLUID_ZOOM_SHA256` (exported by `zoom.js`) in `script-src`.
- **Pages Router**: render `<FluidHead />` inside `<Head>` in `pages/_document.tsx`, and import the
  CSS in `pages/_app.tsx`.

## 5. Checked

The repository's `tests/stacks/next` is this wiring with Next 16.5.3, React 19.3, Tailwind 4.3.5 via
PostCSS, a CSS Module and a static export, with a 1440 frame growing to 1920. It ships every fallback
layer, the utilities write `var()` (so they resolve inside `[data-fluid-fit]`), the
`fluid-desktop:` variant is the 1024 band, and `fluid verify` passes in Chromium, Firefox and WebKit.
