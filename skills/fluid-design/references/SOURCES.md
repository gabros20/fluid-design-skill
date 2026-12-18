# Sources and measurements

Purpose: Where the numbers and rules in this skill come from: the measurements, the test suites that keep them true, and the outside documentation checked.
Read when: A rule or number is questioned, a browser or framework version changes, or before changing a default.
Skip when: Applying the skill; the other references already state each result.
Inputs: None.
Produces: The evidence behind a rule, and how to re-measure it.

## Contents

- [1. Measured in this repository](#1-measured-in-this-repository)
- [2. Kept true by tests](#2-kept-true-by-tests)
- [3. Outside documentation checked](#3-outside-documentation-checked)

## 1. Measured in this repository

| Claim | How |
|---|---|
| Cost of each mode and pattern on resize, first render and animation ([performance.md](performance.md)) | `npm run bench`: a 280-card page per variant in Chromium 161, WebKit 27.2, Firefox 162, December 2026 |
| Fidelity of each mode at 1420×888 ([modes.md](modes.md) §4) | `fluid explain` per mode, matching `fluid verify` in three engines |
| An unguarded custom property collapses to its initial value; `@supports` and `@container` degrade safely ([fallbacks.md](fallbacks.md) §1) | `tests/browser/fallback.test.mjs`, renaming units the engines lack, in three engines |
| Zoom detection per engine ([accessibility.md](accessibility.md) §3) | real Chromium, Safari 26 and Firefox 146 zoom, September 2026; the table of side-panel geometries in `tests/zoom-detect.mjs` |
| Sass `@use` of `fluid/fluid` resolves to `fluid.css` under Vite and Turbopack ([styling.md](styling.md) §3) | built with Astro 7.5.2 and Next 16.5.3 |
| Tailwind ships `min-h-screen` after `min-h-fluid-screen` ([fit.md](fit.md) §2) | the built CSS of the Next fixture |

## 2. Kept true by tests

| Suite | Covers |
|---|---|
| `node scripts/dev/generate-fluid.mjs --check` | generated files current; every config fixture keeps the model's invariants (exact at the frame and phone, held past `growUntil`, fit never larger, no motion or overflow properties) |
| `tests/unit` | config validation, the model, DTCG input, every CLI command |
| `tests/compile.test.mjs` | Sass helpers without deprecation warnings, Tailwind 4 compile |
| `tests/browser/verify.test.mjs` | `fluid verify` in every mode, with a tablet, a grow limit, zoom and a prefix, in three engines |
| `tests/browser/fallback.test.mjs` | the fallback simulations of [fallbacks.md](fallbacks.md) §5 |
| `tests/browser/compat.test.mjs` | the scroll-animation pack's pin, rail and marquee with `data-fluid-fit` on the stage |
| `tests/stacks` | HTML, Astro (Sass, CSS Modules, CSP) and Next (Tailwind, CSS Modules) built and verified |

## 3. Outside documentation checked

- Tailwind CSS 4: `@theme inline`, the `--text-*` and `--spacing-*` namespaces, `@custom-variant`, the
  browser floor (Safari 16.4, Chrome 111, Firefox 128) and 4.1's fallbacks for older browsers.
- Astro 7: styling and preprocessors, `is:inline` scripts, `Astro.csp.insertScriptHash()`.
- Next.js 16: CSS and Tailwind setup with `@tailwindcss/postcss`, CSS Modules, Sass (peer `sass@^1.3.0`),
  CSP nonces through `proxy.ts`.
- caniuse-lite 1.0.30001835 for the support shares in [fallbacks.md](fallbacks.md) §4.
- WCAG 2.2 success criteria 1.4.4 (Resize Text) and 1.4.10 (Reflow).
