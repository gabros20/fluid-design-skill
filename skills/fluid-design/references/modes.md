# Modes: frame, range, static

Purpose: What each sizing mode computes, when to choose it, and what it costs, with the measurements behind the choice.
Read when: Choosing or changing `mode`, explaining why the site looks larger or smaller than the design on a laptop, or a client asks for container-based sizing.
Skip when: The mode is settled and the task is entering sizes ([frame.md](frame.md)) or wiring a stack.
Inputs: The design file (a fixed frame or a component system) and the audience.
Produces: A mode, and the reason for it.

## Contents

- [1. The three modes](#1-the-three-modes)
- [2. Choosing](#2-choosing)
- [3. The maths](#3-the-maths)
- [4. What was measured](#4-what-was-measured)

## 1. The three modes

Every mode writes the same tokens (`--text-body`, `--space-section` …) with the same names, so a
project can change mode without touching a component. Only the values behind them change.

| | `frame` (default) | `range` | `static` |
|---|---|---|---|
| Desktop | proportional to the frame width, exact at it | linear from the phone size at the phone width to the desktop size at the frame width | the desktop size, fixed |
| Above the frame | held at the frame size (or grows to `growUntil`) | held at the desktop size | fixed |
| Phone | the phone design, proportional, held between 0.82× and 1.3× | (same line as desktop) | the phone size, fixed |
| Type | shrinks less than layout (damping) | linear | fixed |
| One-screen sections | `data-fluid-fit` fits the height too | no | no |
| Reads the window | width (and height inside fit) | width | no |

## 2. Choosing

- **`frame`**: the designer drew the site on fixed frames and expects it to look like the file at every
  size. A 1680 frame on a 1420 laptop renders as the same composition at 85%: line breaks, image crops
  and the hero's fold stay where they were drawn. Choose it for marketing, portfolio, brand and
  campaign sites, which is most work from a design file.
- **`range`**: a classic fluid type scale. Sizes interpolate between two drawn values, but the layout
  around them is not proportional, so compositions drift between the frames (at 1420 the headline is
  5% larger than proportional and body copy 16%). Choose it when the design gives two sizes per
  element but no fixed composition: content sites, blogs, documentation with a fluid look.
- **`static`**: components in a container, sizes stepping at the band widths, the Tailwind UI and
  Catalyst way. Nothing follows the window, so a 1420 laptop shows the desktop sizes at 100% (18%
  larger relative to a 1680 frame). Choose it for apps, dashboards and design systems where density
  matters more than composition, or where the client wants sizes that never move.

A site may need both a composition and container-sized components (a marketing site with an app-like
pricing table): keep `frame` for the page, and size the component from its own container with
container queries and the static tokens ([layout.md](layout.md) §4).

## 3. The maths

N is a drawn size, F the frame width, P the phone width, R the root font size (16), d the role's
damping, G the width sizes stop at.

- `frame`, desktop: layout `N/F·100vw`; type `max(N/F·100vw, (1−d)·N/R rem + d·N/F·100vw)`; both
  `min(…, N·G/(F·R) rem)` (the hold). Inside `[data-fluid-fit]` each `vw` term becomes
  `min(N/F·100vw, N/H·100svh)` with H the frame height.
- `frame`, phone: `clamp(0.82·N/R rem, (1−d)·N/R rem + d·N/P·100vw, 1.3·N/R rem)`.
- `range`: `clamp(min rem, a rem + b vw, max rem)` through (P, phone size) and (F, desktop size).
- `static`: `N/R rem`, switched by `@media (min-width: desktopFrom)`.

Below the frame the `max()` keeps type at least proportional, and the rem share holds it up: at 1420,
body copy (d 0.33) renders at 95% where the layout is at 85%. Above the frame `max()` picks the
proportional value for every size, so all lengths share one factor and lines break as drawn.

Sizes are in rem, so a reader who sets a larger default font gets larger type in every mode
([accessibility.md](accessibility.md)).

## 4. What was measured

On a 1420×888 window against a 1680×1050 frame, phone 390 (a 96/44 headline, 18/16 body, 160/72
section padding, as a percentage of the proportional size, 100 = exactly the drawn composition;
`fluid explain 1420x888` in each mode, and the same in all three engines through `fluid verify`):

| Mode | h1 | body | padding |
|---|---|---|---|
| static | 118 | 118 | 118 |
| range | 105 | 116 | 105 |
| frame | 107 | 112 | 100 |

Type above 100 in `frame` is the damping working as intended (text stays readable on a small laptop);
the layout is exact. Cost per resize step, from `npm run bench` in this repository (Chromium /
WebKit / Firefox, ms): static 0.7 / 3.0 / 0.9, range 2.2 / 5.1 / 1.6, frame 2.2 / 5.1 / 1.8. A
height-only resize costs under 0.1 ms in every mode outside a fit section. Scrolling costs nothing
extra in any mode. [performance.md](performance.md) has the full table.
