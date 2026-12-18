# Media: images, SVG and video on a fluid page

Purpose: How to size, reserve and choose sources for images, SVG and video so they scale with the composition without layout shift or oversized downloads.
Read when: Placing any `<img>`, `<picture>`, inline or external SVG, `<video>`, or background image; writing a `sizes` attribute; an image is blurry on a large screen or shifts the layout on load.
Skip when: The task has no media.
Inputs: The drawn size of each media box, the frame and `growUntil`.
Produces: Media that keeps its drawn size and crop, reserves its space, and downloads the right candidate.

## Contents

- [1. Sizing and reserving](#1-sizing-and-reserving)
- [2. sizes on a proportional page](#2-sizes-on-a-proportional-page)
- [3. SVG](#3-svg)
- [4. Video](#4-video)

## 1. Sizing and reserving

Size the box, let the media fill it:

```css
.card-media { aspect-ratio: 4 / 3; width: 100%; }
.card-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
.avatar { width: calc(56 * var(--fluid-k)); aspect-ratio: 1; border-radius: 50%; }
```

- Always give `width` and `height` attributes (the intrinsic size) or an `aspect-ratio`, so the space
  is reserved before the file arrives.
- A box that spans the grid takes its width from the grid; a drawn fixed size uses
  `calc(N * var(--fluid-k))` or a `space` token.
- A full-bleed hero image inside `[data-fluid-fit]` fills the section with `object-fit: cover`; set
  `object-position` to keep the subject in view when the window is wider than the frame's shape.

## 2. sizes on a proportional page

On a proportional page an image drawn 640 wide on a 1680 frame is `640/1680 × 100vw` wide, up to the
width sizes stop growing. Write that:

```html
<img src="card-960.jpg" width="960" height="720" alt="…"
     srcset="card-480.jpg 480w, card-960.jpg 960w, card-1440.jpg 1440w"
     sizes="(min-width: 1680px) 640px, (min-width: 1024px) 38.1vw, calc(100vw - 40px)">
```

- Desktop: `drawn ÷ frame width × 100vw`, then the drawn size in px from the width sizes stop at
  (`growUntil`; with `"frame"`, the frame width). With `"growUntil": 1920`, the last entry becomes
  `(min-width: 1920px) 731px` (640 × 1920/1680).
- Phone: the phone design's share of the window (`100vw - 2 × gutter` for a full-width image).
- The browser multiplies by the device pixel ratio itself; provide candidates up to about 2× the
  largest rendered width.
- In Astro use `<Image>`/`<Picture>` with `widths` and the same `sizes`; in Next, `next/image` with
  `sizes`. Both generate the candidates; neither knows the page is proportional, so `sizes` is yours.

## 3. SVG

- Inline SVG for icons that take the text colour: `width: 1em; height: 1em; fill: currentColor`, so
  they follow the token of the text around them.
- Give every inline or `<img>` SVG a `viewBox`; without one it cannot scale.
- An SVG with no `width`/`height` of its own renders at the default 300×150 wherever CSS does not
  size it; give `<img src="*.svg">` its `width` and `height` attributes.
- Strokes that should stay one physical px: `vector-effect: non-scaling-stroke`.

## 4. Video

```html
<video autoplay muted loop playsinline preload="metadata" poster="loop-poster.jpg"
       width="1920" height="1080" style="width: 100%; height: auto"></video>
```

- `poster` the first frame, so the box is filled before playback.
- `playsinline` and `muted` for autoplay on iOS.
- Respect reduced motion: pause autoplaying loops under `prefers-reduced-motion: reduce` (the motion
  layer's job; fluid-design only sizes the box).
- Pick the source by the rendered width the same way as images (a `<source media>` per band).
