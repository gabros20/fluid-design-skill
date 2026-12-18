---
name: fluid-design
description: >-
  Size a website from its design file: frame and phone sizes become tokens that render the site as
  a proportional copy of the Figma frame, with one-screen heroes and pinned scenes that fit any
  window, and CSS fallbacks that hold in old browsers. HTML, Astro or Next.js; CSS, Sass, CSS
  Modules or Tailwind 4. Use for "match the Figma at every size", fluid type and spacing,
  clamp()/vw/svh, a hero cut off on a short laptop, iOS viewport units, browser zoom, or CSS that
  collapses in older Safari, even if nobody says "fluid". Not for animation.
---

# Fluid design

## What it does

A designer draws a site on a desktop frame (1680×1050 by default) and a phone frame (390). This
skill turns every drawn size into a **token** (`--text-body`, `--space-section`) whose value follows
the window, so the site is the drawing at every size:

- **frame mode** (default): desktop is proportional to the frame and exact at its width; sizes stop
  growing at the frame (or at `growUntil`); type shrinks less than layout on small laptops; the phone
  design scales between 0.82× and 1.3×. **range** and **static** modes are there for designs that are
  not drawn on a fixed frame ([modes.md](references/modes.md)).
- **The height arm**: `data-fluid-fit` on a hero or a pinned stage also fits the window's height, so
  it stays exactly one screen on a short window, and nothing else on the page depends on the height.
- **Fallbacks**: `fluid.css` is layered so a browser without a feature stops at the last layer it
  understands; nothing collapses.

Every rule here keeps its reason. Read the reason before bending a rule: the cheap alternative was
usually measured and lost.

## Boundary

fluid-design sizes things. It writes no animation, no reset, and never sets `transform`, `translate`,
`scale`, `opacity`, `overflow` or `will-change`. Motion code (the scroll-animation pack, GSAP, Motion)
owns those, and reads from this skill only `data-fluid-fit` on a pin stage, `DESKTOP_QUERY` and `k()`
from `fluid.js` ([contract.md](references/contract.md) §6).

## Workflow

1. **Inspect** the project before asking anything: framework, styling, existing config, global
   stylesheet, motion layer, audience ([start.md](references/start.md) §1).
2. **Decide** the mode and read the frame numbers off the design ([start.md](references/start.md) §2,
   [frame.md](references/frame.md)).
3. **Generate**: `npx fluid-design-cli@3 init`, then `fluid add` the design's sizes. Never hand-write
   or copy the generated files: they hold computed numbers and fallback layers a rewrite loses, and
   `fluid generate` refuses to overwrite a hand-edited one.
4. **Wire** the stack (table below), then write sections on the tokens.
5. **Check**: `fluid check` (CI gate), `fluid explain <W>x<H>`, `fluid verify <url>` in three engines
   ([verification.md](references/verification.md)).

## Route by stack

Read the framework reference, then the styling reference, then the task.

| Framework | Read | Head script (with `zoom: true`) |
|---|---|---|
| Plain HTML, a static-site generator, Vite | [stack-html.md](references/stack-html.md) | `zoom.classic.js` |
| Astro | [stack-astro.md](references/stack-astro.md) | `<FluidHead />` (adds its CSP hash) |
| Next.js (App or Pages Router) | [stack-next.md](references/stack-next.md) | `<FluidHead nonce={…} />` |

| Styling | Generated helper | Read |
|---|---|---|
| CSS, scoped `<style>`, CSS-in-JS | none: `var(--text-body)` | [styling.md](references/styling.md) §2, §5 |
| CSS Modules | none: modules read the custom properties | [styling.md](references/styling.md) §2 |
| Sass | `_index.scss`: `@use '…/fluid'`, `fluid.token()`, `fluid.k()`, mixins | [styling.md](references/styling.md) §3 |
| Tailwind 4 | `tailwind.css`: `text-*`, `p-*`, `fluid-desktop:` | [styling.md](references/styling.md) §4 |

## Route by task

| Task | Read |
|---|---|
| Starting: inspect, decide, initialise, enter sizes | [start.md](references/start.md) |
| Frame, range or static; why a laptop shows 85%; the maths | [modes.md](references/modes.md) |
| Reading frame and sizes off Figma; `growUntil`; tablet; damping | [frame.md](references/frame.md) |
| Naming tokens, one-off numbers (`--fluid-k`), DTCG token files as the source, sizes in JS | [tokens.md](references/tokens.md) |
| A hero or pinned scene that must fit one screen; svh/lvh/dvh; sticky and overflow | [fit.md](references/fit.md) |
| Sections, the page container, grids, full bleed, container queries | [layout.md](references/layout.md) |
| Images, SVG, video, `sizes` on a proportional page | [media.md](references/media.md) |
| Old browsers: what collapses, the rules, how `fluid.css` is layered, testing it | [fallbacks.md](references/fallbacks.md) |
| Reader font size, browser zoom, `zoom: true`, WCAG 1.4.4 and 1.4.10 | [accessibility.md](references/accessibility.md) |
| What each pattern costs; resize, scroll and animation | [performance.md](references/performance.md) |
| Gates, `fluid verify`, windows to check, a change that does not show up | [verification.md](references/verification.md) |
| A fluid-design 2 project, a project whose own token script writes fluid sizes, or a site with hand-written sizes | [migration.md](references/migration.md) |
| An exact property, file, export or command | [contract.md](references/contract.md) |
| Every config field and default | [config.md](references/config.md) (generated) |
| Where a number or rule comes from | [SOURCES.md](references/SOURCES.md) |

## Invariants

Break one and the system stops working:

1. **Components read tokens, never restate sizes.** A px or rem size next to the tokens does not
   follow the frame: at 1420 it is 18% too large beside the scaled layout (`fluid audit`:
   `raw-font-size`).
2. **One source of truth.** Sizes live in `fluid.config.json` (or its DTCG source); change them there
   and run `fluid generate`. The generated folder is never edited.
3. **New units in a custom property go behind `@supports`.** A custom property with a unit the browser
   lacks is kept, then invalid where used, and the property falls to its initial value: font-size
   16px, padding 0. An earlier value does not help (`unguarded-unit`, [fallbacks.md](references/fallbacks.md)).
4. **Multiply by a plain number.** `calc(12 * var(--fluid-k))`; `12px * var(--fluid-k)` is invalid and
   the declaration is dropped (`length-times-length`).
5. **The height arm is scoped.** `data-fluid-fit` on the section that must be one screen, never on
   the page: inside it every size depends on the height, which costs a restyle on each height change.
6. **Sizes use svh, pins use lvh, nothing uses dvh.** dvh moves while the toolbar slides and reflows
   the page during scroll; a pin stage is read with the toolbar hidden.
7. **Never `overflow: hidden` or `transform` above a sticky element.** The ancestor becomes the
   scroller and the pin stops pinning; use `overflow-x: clip` (`overflow-above-sticky`).
8. **Rem, never a px root.** `html { font-size: 16px }` blocks the reader's font setting; set
   `rootFontSize` in the config instead.
9. **The bands are the generated widths.** Media queries, Sass mixins and Tailwind variants use
   `desktopFrom` (and the tablet `from`); a nearby breakpoint makes a band where no design exists.

## Commands

```bash
fluid init                         # config + generated folder (asks for the frame on a terminal)
fluid add text-hero 120/48 --role display
fluid generate [--check|--watch]
fluid check                        # CI: config, generated files, audit errors
fluid explain 1420x888 [--fit] [--zoom 1.25] [--font 20]
fluid audit [dir]
fluid verify http://localhost:4321/
fluid migrate [--write]
```

The skill folder carries the same CLI as `bin/fluid` (Node 20+), so it works without installing the
package.
