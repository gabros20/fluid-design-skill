# One screen: the height arm, heroes, pinned scenes, mobile viewports

Purpose: How a section stays exactly one screen on any window (the height arm), how that works with pinned scroll scenes, and the viewport-unit rules on iOS and Android that keep it stable.
Read when: Building a hero, a full-screen section, a pinned or scroll-driven scene, anything sized to the viewport height, or a section looks cut off or too tall on a short laptop or a phone.
Skip when: The section scrolls normally and nothing about it depends on the window's height.
Inputs: The section, the frame height, the motion layer if there is one.
Produces: A section that fits one screen without clipping, pins that keep pinning, viewport units chosen correctly.

## Contents

- [1. The height arm](#1-the-height-arm)
- [2. A one-screen hero](#2-a-one-screen-hero)
- [3. Pinned scenes (scroll-animation)](#3-pinned-scenes-scroll-animation)
- [4. Viewport units on mobile](#4-viewport-units-on-mobile)
- [5. Sticky and overflow](#5-sticky-and-overflow)

## 1. The height arm

A frame is drawn for a window shape: 1680×1050 is 16:10. A 1440×760 laptop window with the bookmarks
bar open is wider than that, so a hero drawn to fill the frame's height is 900 px tall scaled by width
alone, 140 px taller than the window. The height arm fixes that where it matters, and only there.

`data-fluid-fit` on an element redefines every token inside it on the desktop band as the smaller of
the width scale and the height scale:

```
k = min(100vw / frameWidth, 100svh / frameHeight)
```

So a section drawn 1050 tall is exactly one screen, whichever axis binds, and everything in it keeps
its drawn proportions. Outside the scope nothing reads the height: a height-only resize restyles
nothing ([performance.md](performance.md)). Inside it, `--fluid-screen` is one screen and `--fluid-k`
is one drawn px at the fitted scale.

```bash
fluid explain 1440x760          # width scale: one drawn px is 0.857px, so a 1050-tall section is 900px
fluid explain 1440x760 --fit    # inside [data-fluid-fit]: one drawn px is 0.724px, the section is 760px
```

The arm is frame mode, desktop band only; on phones the width already binds. It is on by default
(`"fit": true`); `"fit": false` removes the CSS for it.

## 2. A one-screen hero

```html
<section class="hero" data-fluid-fit>
  <h1>Drawn at the frame</h1>
  <p>…</p>
</section>
```

```css
.hero {
  box-sizing: border-box;
  min-height: var(--fluid-screen);   /* one screen, exactly */
  padding: var(--space-section) var(--fluid-gutter);
  display: grid;
  align-content: center;
}
```

- `--fluid-screen` always holds a valid length (`100vh` in browsers without `min()` or `svh`), so it
  needs no fallback declaration before it. With Tailwind use `min-h-fluid-screen` alone: Tailwind
  orders its utilities itself, and `min-h-screen min-h-fluid-screen` ships `min-h-screen` last, so
  it wins.
- `box-sizing: border-box`, so the padding is inside the one screen.
- `min-height`, not `height`: if a reader's large font makes the content taller, the section grows
  instead of clipping.
- Put `data-fluid-fit` on the section, not on `body` or a page wrapper: a fit scope makes everything
  in it depend on the window height, and on a whole page that cost 1.3 ms per height step in Chromium
  and 3.2 ms in WebKit.
- Media in the hero sized with tokens or `--fluid-k` shrinks with it; `object-fit: cover` on a full
  bleed image keeps it filling the box ([media.md](media.md)).

## 3. Pinned scenes (scroll-animation)

The scroll-animation pack (3.1+) pins a scene with CSS sticky: `<motion-pin>` holds a
`[data-pin-stage]` that is `position: sticky; top: 0; height: 100lvh`. fluid-design never sets the
stage's size; it sizes what is inside it. Put the scope on the stage:

```html
<motion-pin style="--runway: 3">
  <div data-pin-stage data-fluid-fit>
    <section data-act><h1>…</h1><p>…</p></section>
    <section data-act><h1>…</h1><p>…</p></section>
  </div>
</motion-pin>
```

- The stage keeps the pack's `100lvh`. The content inside is fitted to `100svh`, which is never taller,
  so the act fits the stage whether the iOS toolbar is shown or hidden.
- fluid-design writes no `transform`, `translate`, `scale`, `opacity`, `overflow` or `will-change`,
  anywhere. Those belong to the motion layer, one writer per property. A pin, a rail and a marquee run
  unchanged inside `.fluid-page` (the compatibility suite in this repository checks it in Chromium,
  Firefox and WebKit).
- Distances the motion code needs (a rail's travel, a parallax offset) come from the layout itself or
  from `k()` in `fluid.js`, read on refresh ([tokens.md](tokens.md) §5). The rail's own dwell
  (`--rail-dwell`) is the pack's and stays in lvh.
- Never put `transform` or `overflow: hidden` on the stage or an ancestor: the stage stops pinning (§5).

## 4. Viewport units on mobile

| Unit | Is | Use for |
|---|---|---|
| `svh` | the viewport with the browser toolbars shown (the smallest) | sizes: a one-screen section, `--fluid-screen` |
| `lvh` | the viewport with the toolbars hidden (the largest) | a pinned stage, which is read while scrolling, when iOS has hidden its toolbars |
| `dvh` | whichever is current | almost never: it changes while the toolbar animates, so everything sized by it reflows during scroll (`fluid audit` rule `dvh-size`) |
| `vh` | on iOS the large viewport | a fallback written before an `svh` value, never alone (rule `vh-without-svh`) |

- Write the old unit first, then the new one: `min-height: 100vh; min-height: 100svh;` (§ fallbacks:
  [fallbacks.md](fallbacks.md)). A browser without `svh` (Safari before 15.4, Chrome before 108) drops
  the second declaration and keeps the first.
- Inside a custom property, or in any value that also has `var()`, the old-first trick does not work:
  guard it with `@supports (height: 1svh)` as `fluid.css` does (rule `unguarded-unit`). A minifier
  can also drop the old value when every build target has the new one (fallbacks.md §1).
- iOS Safari before 17.4 could report the large viewport for `svh` after returning to a tab; content
  sized with `min-height` grows past the fold there instead of clipping.
- Safe areas: `padding-bottom: max(var(--space-gap), env(safe-area-inset-bottom, 0px))`, with the
  second argument to `env()` (rule `env-no-fallback`), and `viewport-fit=cover` in the viewport meta
  only when the design runs under the notch.

## 5. Sticky and overflow

`position: sticky` sticks to the nearest ancestor that scrolls. `overflow: hidden`, `auto` or
`scroll` on any ancestor makes that ancestor the scroller: it never scrolls, so the element never
sticks. A `transform` on an ancestor breaks fixed positioning in the same way.

- To stop horizontal overflow, use `overflow-x: clip` on the element that overflows, or on `html`
  (it clips without creating a scroller). `overflow-x: hidden` on a page wrapper is the common bug
  (rule `overflow-above-sticky`). On `body` it moves to the viewport only while `html` has no overflow
  of its own (rule `overflow-on-body`).
- `.fluid-page` sets no overflow and no transform. Keep it that way in overrides.
- Browsers without `overflow: clip` (Safari before 16) ignore it; write `overflow: hidden` first only
  on an element that has no sticky descendants.
