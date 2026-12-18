# Layout: the page container, grids, full bleed, container queries

Purpose: How sections, the page container and grids are built on the tokens, how a strip runs edge to edge, and where container queries belong.
Read when: Building or converting a section, a grid, a full-bleed band, a reusable component placed at different widths, or a row that does not fit.
Skip when: The task is type or media alone.
Inputs: The section's drawing at the frame and the phone frame.
Produces: A section that keeps its composition at every width and reflows only at the band.

## Contents

- [1. A section](#1-a-section)
- [2. Grids](#2-grids)
- [3. Full bleed](#3-full-bleed)
- [4. Container queries for components](#4-container-queries-for-components)
- [5. A row that does not fit](#5-a-row-that-does-not-fit)

## 1. A section

```html
<section class="feature">
  <div class="fluid-page">
    <h2>…</h2>
    <div class="feature-grid">…</div>
  </div>
</section>
```

```css
.feature { padding-block: var(--space-section); }
.feature-grid { display: grid; gap: var(--space-gap); }
@media (min-width: 1024px) { .feature-grid { grid-template-columns: 5fr 7fr; } }
```

- `.fluid-page` is the container: full width up to `--fluid-page-max`, centred, with
  `--fluid-gutter` as side padding. The max width and the padding sit on the same box.
- A text measure (`max-width: 38em`) goes on the text inside the container, never on the container.
- Vertical rhythm from tokens (`--space-section`, `--space-block`, `--space-stack`), never raw px.
- Do not put `overflow: hidden` or `transform` on the section if anything inside is sticky
  ([fit.md](fit.md) §5).

## 2. Grids

The frame's grid (12 columns, a gutter) becomes `fr` columns and a gap token:

```css
.grid-12 { display: grid; grid-template-columns: repeat(12, 1fr); column-gap: var(--space-gap); }
.span-5  { grid-column: span 5; }
```

Because the gap and the container scale together, columns keep their drawn widths at every desktop
size. On the phone band, switch the template at the band (`@media (max-width: 1023.98px)`, or the
styling's helper), not with `auto-fill` and a minimum width: a min width in px reflows at a window the
designer never drew.

## 3. Full bleed

A band that runs edge to edge with content aligned to the container:

```css
.bleed { padding-inline: max(var(--fluid-gutter), (100% - var(--fluid-page-max)) / 2 + var(--fluid-gutter)); }
```

or put `.fluid-page` inside a full-width wrapper. Use `overflow-x: clip` on a strip that scrolls
sideways (a marquee track), never `hidden` on an ancestor of a pin.

## 4. Container queries for components

A component reused at different widths (a card in a 3-column grid and in a sidebar) can adapt to its
own box:

```css
.card-slot { container-type: inline-size; }
.card { display: grid; gap: var(--space-stack); }
@container (min-width: 30rem) { .card { grid-template-columns: 1fr 2fr; } }
```

- The base layout is outside the query, so a browser without container queries (Safari before 16)
  keeps it ([fallbacks.md](fallbacks.md)).
- Size the component's type and spacing with the page tokens; use container queries to change its
  **layout**. Container units (`cqi`) for sizes cost 3–5× on every resize when used page-wide
  ([performance.md](performance.md)); keep them to the component that needs them, and guard them
  with `@supports (width: 1cqi)` when they sit in a custom property.
- A container is a size-containment boundary: its own width cannot depend on its content. Put
  `container-type` on a wrapper whose width comes from the grid.

## 5. A row that does not fit

When a row drawn at the frame (a nav with eight links, a logo strip) is wider than a laptop window
in another language or with a larger reader font:

1. Let it wrap (`flex-wrap: wrap`) with the same gap token, or
2. switch it to its phone form at the desktop band (a menu button), or
3. scroll it sideways inside `overflow-x: auto` with `scroll-snap`, on the row itself.

Never shrink its type below the token to make it fit: that breaks the scale for one element.
