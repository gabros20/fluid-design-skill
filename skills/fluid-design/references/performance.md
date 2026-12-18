# Performance: what fluid sizing costs

Purpose: The measured main-thread cost of each mode and pattern on resize, scroll, first render and animation, and the rules that keep it low.
Read when: Choosing between patterns for speed, a page janks on resize or during an animation, someone proposes container units for the whole page, or a performance budget needs numbers.
Skip when: Nothing is being changed about how sizes are computed.
Inputs: The patterns in question.
Produces: A choice with its measured cost.

## Contents

- [1. Measured](#1-measured)
- [2. Rules](#2-rules)
- [3. Animation](#3-animation)
- [4. Images and fonts on a growing page](#4-images-and-fonts-on-a-growing-page)

## 1. Measured

`npm run bench` in the fluid-design repository: a 40-section page with 280 cards, each variant in an
iframe, style and layout forced and timed per step. Median ms per step, 3 trials, December 2026
(Chromium 161 / WebKit 27.2 / Firefox 162, Apple silicon):

| Variant | First render | Width resize | Height resize | Phone resize | Animation step |
|---|---|---|---|---|---|
| `static` | 1.7 / 6.7 / 2.2 | 0.7 / 3.0 / 0.9 | 0.02 / 0.04 / 0.04 | 1.1 / 4.1 / 1.3 | 2.2 / 5.6 / 1.7 |
| `range` | 1.6 / 6.7 / 2.2 | 2.2 / 5.1 / 1.6 | 0.07 / 0.1 / 0.07 | 3.1 / 6.7 / 2.2 | 2.1 / 5.6 / 1.7 |
| `frame` | 1.6 / 6.7 / 2.2 | 2.2 / 5.1 / 1.8 | 0.07 / 0.1 / 0.07 | 1.6 / 5.0 / 1.6 | 2.0 / 5.4 / 1.6 |
| `frame` without `@property` | 1.6 / 6.6 / 2.2 | 2.3 / 5.2 / 1.7 | 0.38 / 1.1 / 0.36 | 1.8 / 5.6 / 1.8 | 3.0 / 5.5 / 1.6 |
| `frame`, whole page in `[data-fluid-fit]` | 1.6 / 6.7 / 2.3 | 1.7 / 4.4 / 1.6 | 1.3 / 3.2 / 1.0 | 1.8 / 5.1 / 1.6 | 2.1 / 5.6 / 1.6 |
| container units on every section and card | 5.7 / 14.1 / 6.9 | 10.3 / 17.9 / 6.3 | 3.7 / 0.1 / 0.1 | 10.2 / 10.6 / 3.2 | 4.2 / 8.2 / 2.1 |

- A width resize changes every size, so it costs a full relayout in every fluid mode (`static` is
  cheaper only because nothing changes between its breakpoints). Resizes are rare and short.
- Scrolling costs nothing extra in any mode: no size reads the scroll position.
- Registered tokens (`@property … inherits: true`) make a height-only resize free outside fit scopes
  (iOS toolbars change the height during scroll on some pages) and make main-thread animations that
  read a token cheaper.
- Container units used page-wide cost 3–5× on every resize and first render. Use container queries
  for components that need them ([layout.md](layout.md) §4), not as the page's sizing.

## 2. Rules

1. **Keep fit scopes small.** `data-fluid-fit` on the hero or the pin stage, not the page: inside a
   scope every token depends on the height (1.0–3.2 ms per height step for a whole page).
2. **Keep the registrations.** `fluid.css` registers its tokens; removing the `@property` rules
   makes height changes and token animations several times slower.
3. **No page-wide container units.** Size the page with the tokens; size a component from its
   container only where the component is reused at different widths.
4. **Never write sizes from JavaScript on resize.** The tokens already follow the window; a resize
   handler that sets `style.fontSize` forces extra layouts. Read with `px()` from `fluid.js` when
   code needs a number, inside a refresh callback.
5. **Do not transition font-size or padding.** Transition `transform` and `opacity`.

## 3. Animation

Motion that animates `transform` and `opacity` runs on the compositor and costs nothing here. A
main-thread animation whose keyframes read a token (`font-size: var(--text-body)` → `var(--text-hero)`)
re-resolves the token on each frame: 2 ms per step for 240 elements in Chromium, 5.5 ms in WebKit.
Animate a scale instead, with the distance from `k()`:

```js
import { k } from './styles/fluid/fluid.js'
el.animate([{ translate: `0 ${k(40)}px`, opacity: 0 }, { translate: '0 0', opacity: 1 }], 600)
```

## 4. Images and fonts on a growing page

- A proportional page shows larger images on larger screens. `sizes` must say so, or the browser
  downloads a candidate that is too small above the frame (the hold stops growth at `growUntil`, so
  that is the largest). Details in [media.md](media.md) §2.
- Preload the one or two fonts the first screen uses; `font-display: swap` with a size-adjusted
  fallback keeps the layout from shifting when the font arrives.
