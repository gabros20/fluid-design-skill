# Verification: proving the sizes, the fallbacks and the stylesheet

Purpose: The checks that prove a fluid site renders as designed: the CLI gates for CI, the browser comparison against the model, the window matrix to look at by hand, and what to do with a stale stylesheet.
Read when: Before shipping, after changing the config or a section, when a size looks wrong, or when a change does not show up in the browser.
Skip when: Nothing about sizing changed.
Inputs: The project, and a running build (dev server or preview) for the browser checks.
Produces: Green gates, and a short list of anything that needs a person's eyes.

## Contents

- [1. The gates](#1-the-gates)
- [2. fluid verify](#2-fluid-verify)
- [3. Windows to look at](#3-windows-to-look-at)
- [4. A change does not show up](#4-a-change-does-not-show-up)

## 1. The gates

```bash
fluid check                       # config valid, generated files current, no audit errors: exit 1 otherwise
fluid generate --check            # only the generated files
fluid audit src --json            # every finding with its rule, file and line
```

Run `fluid check` in CI next to the build. The audit reads CSS, SCSS and the `<style>` blocks of
`.astro`, `.vue`, `.svelte` and `.html` files, and skips the generated folder, dependencies, build
and test output, and folders named `vendor` (third-party copies are not the project's CSS). Errors fail the
check; warnings are listed by `fluid audit` with each rule's reason and fix ([fallbacks.md](fallbacks.md)
§2 for the fallback rules, [fit.md](fit.md) for the viewport and sticky ones).

## 2. fluid verify

Loads a running page in real browsers and compares what they compute with the model:

```bash
npm i -D playwright && npx playwright install chromium firefox webkit
fluid verify http://localhost:4321/
fluid verify http://localhost:3000/ --engines chromium --checks build,fidelity
```

| Check | Passes when |
|---|---|
| `build` | the served `--fluid-build` matches this config: the browser has the current stylesheet |
| `fidelity` | every token is within 0.5px of the model at 360×740, the phone frame, the tablet frame (if any), the desktop switch, a laptop at 84.5% of the frame, the frame, and 114% of it |
| `fit` | inside the first `[data-fluid-fit]` on a window shorter than the frame's shape, the tokens are the fit values |
| `font` | with a reader font of 20px, type grows by the model's amount (Chromium and Firefox) |
| `fallback` | with every `@supports` rule removed, each token lands on its static size and none on 0 |
| `perf` | style and layout per resize step, width and height (Chromium; reported, never failed) |

Exit 1 on a failure, with the token, window and both values. Use it against a production build too:
minifiers and CSS transformers can reorder or drop declarations, and `fallback` catches that.

## 3. Windows to look at

`fluid explain` gives the numbers for any window without a browser; look at these by eye, side by side
with the design file:

| Window | Why |
|---|---|
| 390×844, 430×932 | the phone frame and a large phone |
| 360×740 | the smallest common phone: the phone design at about 92% |
| 834×1194, 1024×768 | a portrait tablet (phone design, held at 1.3×) and the desktop switch |
| 1280×720, 1440×760 | a short laptop: one-screen sections need `data-fluid-fit` |
| 1420×888 | a 14" laptop: layout about 85%, type about 90–95% |
| the frame (1680×1050) | exact: compare with the design file |
| 1920×1080, 2560×1440 | above the frame: held (or growing to `growUntil`), centred |

Also: 200% browser zoom on a 1440 window ([accessibility.md](accessibility.md)), and an iPhone in Safari
with the toolbar shown and hidden for anything one screen tall ([fit.md](fit.md) §4).

## 4. A change does not show up

1. `fluid generate --check`: did the config change without a generate?
2. `fluid verify <url> --checks build`: is the browser serving an older `fluid.css` (a cache, a CDN,
   a build that did not rerun)? The `--fluid-build` value names the config hash it came from.
3. A token reads as expected in `fluid explain` but not on the element: something later in the
   cascade overrides the property, or the element reads a raw value (`fluid audit` rule `raw-font-size`).
4. Inside `[data-fluid-fit]`, values are the fitted ones by design; compare with `fluid explain --fit`.
