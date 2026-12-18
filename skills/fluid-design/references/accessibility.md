# Accessibility: reader font size, browser zoom, reflow

Purpose: How fluid sizes respond to the reader's default font size and to browser zoom, when to turn on zoom compensation, and the checks that prove text can be enlarged (WCAG 1.4.4) and reflows (1.4.10).
Read when: Shipping any frame or range site, a client or audit asks about zoom or text size, text does not grow under Cmd/Ctrl +, or setting `zoom` in the config.
Skip when: The site is in `static` mode and you only need to know it zooms normally (it does: it has no vw).
Inputs: The config's mode and `zoom` setting, the framework (for the head script).
Produces: A site whose text grows with the reader's font setting and with zoom, and a verified claim of it.

## Contents

- [1. Reader font size](#1-reader-font-size)
- [2. Browser zoom](#2-browser-zoom)
- [3. Turning on compensation](#3-turning-on-compensation)
- [4. Checks](#4-checks)

## 1. Reader font size

Every size is emitted in rem, and the rem share of type is what holds it up below the frame, so a
reader who sets their browser's default font to 20px gets larger type everywhere:

```bash
fluid explain 1680x1050 --font 20    # type +10% at the frame (the rem share scales, the vw share does not)
fluid explain 390x844 --font 20      # phone type +4–10%, with the layout almost unchanged
```

- Never set `html { font-size: 16px }` (or any px). It overrides the reader's setting for the whole
  page. If a design needs a different root, set `rootFontSize` in the config instead: tokens are
  computed against it and stay in rem.
- `html { font-size: 100% }` or nothing is correct.
- Layout tokens (`space`) are purely proportional on desktop and do not grow with the font setting,
  so larger text reflows inside the same composition. That is intended.
- `fluid audit` reports `font-size` in px outside the tokens (rule `raw-font-size`).

## 2. Browser zoom

Desktop zoom (Cmd/Ctrl +) makes the CSS viewport smaller by the zoom factor. A size built on `vw`
shrinks in CSS px by the same factor, so it stays the same physical size: zoom does nothing to it.

| Mode | Type at 125% zoom on a 1680 window (physical size, against 100%) |
|---|---|
| `static` | 125%: rem only, zoom works as on any site |
| `frame`, `zoom: false` | display about 110%, copy about 117%: only the rem share grows |
| `frame`, `zoom: true` | 125% |
| any mode, zoom past the band | the phone design takes over at a CSS width under `desktopFrom` (200% on a 1680 window), and type grows well past 200% |

`fluid explain 1680x1050 --zoom 1.25` prints the CSS px under that zoom (multiply by the zoom for
the physical size).

For most sites `zoom: false` passes WCAG 1.4.4 already: copy grows by its rem share, and by 200% the
phone design has taken over on any window narrower than 2048. A site with large vw-heavy type, an
audience that zooms (older readers, public sector), or an audit that tests 125–175% should turn on
compensation.

## 3. Turning on compensation

```json
"zoom": true
```

`fluid generate` then multiplies the `vw` terms of **type tokens only** by `var(--fluid-zoom, 1)` and
writes a head script for the framework:

| Framework | File | Put it |
|---|---|---|
| `html` | `zoom.classic.js` | `<script src="/…/fluid/zoom.classic.js"></script>` first in `<head>`, not `type="module"` (a module runs after first paint, so a zoomed page would jump) |
| `astro` | `FluidHead.astro` | `<FluidHead />` first in `<head>` of the layout; it adds its hash to Astro's CSP when `security.csp` is on |
| `next` | `FluidHead.tsx` | `<head><FluidHead nonce={nonce} /></head>` in `app/layout.tsx`; a server component |

`zoom.js` exports `installFluidZoom`, `FLUID_ZOOM_INLINE` and `FLUID_ZOOM_SHA256` for other setups;
under a hash-based CSP allow `'sha256-…'` from `FLUID_ZOOM_SHA256` in `script-src`.

How it decides the zoom: Chromium is read from `outerWidth/innerWidth` agreeing with
`devicePixelRatio` and with the height axis; Safari from its zoom steps and the height axis. Firefox
gives no unambiguous signal and reads 1 (uncompensated, never inflated). A side panel or docked
DevTools fails the height check and reads 1. The value lives in an adopted stylesheet, so it adds no
attribute to `<html>` and causes no hydration warning.

Layout tokens are not compensated: the page keeps fitting the zoomed window and the larger text
reflows inside it, which is what WCAG 1.4.10 (reflow) asks for.

## 4. Checks

```bash
fluid verify http://localhost:4321 --checks font    # sets the reader font to 20 and compares with the model
fluid explain 1440x900 --zoom 2                     # the band and sizes at 200% zoom
```

By hand: at 200% zoom in Chrome and Safari, body text is at least twice its size or the phone design
has taken over, nothing overlaps, and no horizontal scrollbar appears. Headlines in `[data-fluid-fit]`
may wrap at high zoom; the section grows (`min-height`) instead of clipping. Test reduced motion
separately: fluid-design adds no motion.
