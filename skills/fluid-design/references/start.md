# Start: inspect, decide, initialise

Purpose: The first pass on any project: what to look at, which questions decide the setup, and the commands that create it.
Read when: Starting fluid-design in a project, new or existing, or picking it up without a `fluid.config.json` you understand.
Skip when: The config exists and the task is one section, one token or one bug; go to the reference for that.
Inputs: The repository, and the design file or its numbers (frame sizes, type and spacing sizes).
Produces: A decided mode and frame, a `fluid.config.json`, the generated folder, and the one import wired in.

## Contents

- [1. Inspect](#1-inspect)
- [2. Decide](#2-decide)
- [3. Initialise](#3-initialise)
- [4. Enter the sizes](#4-enter-the-sizes)
- [5. Wire and check](#5-wire-and-check)

## 1. Inspect

Look before asking. Each answer here is a question you do not have to put to the user.

| Look at | It tells you |
|---|---|
| `package.json` dependencies | framework: `next`, `astro`, or neither (`html`); styling: `tailwindcss` 4 → `tailwind`, `sass` → `scss`, `*.module.css` files → `modules`, else `css` |
| An existing `fluid.config.json` | `"version": 3` → edit it; 2 or none → `fluid migrate` ([migration.md](migration.md)) |
| The global stylesheet (`globals.css`, `src/styles/*.css`) | where the import goes, and sizes already in use (`font-size: 18px`, `clamp(…)`) |
| `html { font-size: … }` in px | it blocks the reader's font size; flag it ([accessibility.md](accessibility.md)) |
| `overflow: hidden` on `html`, `body` or a page wrapper | it breaks sticky pins; `fluid audit` reports it ([fit.md](fit.md)) |
| A motion layer (the scroll-animation pack, GSAP, Motion) | the pin stages that take `data-fluid-fit` ([fit.md](fit.md) §3) |
| A browserslist, or a client brief naming old devices | how far back the fallbacks must hold ([fallbacks.md](fallbacks.md)) |

`fluid init` detects the framework and styling the same way; read its first line to confirm.

## 2. Decide

Three questions, in this order. Ask only what inspection and the design file cannot answer.

**Is the design drawn on a fixed frame?** A Figma (or Sketch, Penpot) file with a desktop frame of a
set width (1680, 1440, 1920) and a phone frame (390, 402, 375) means **`frame` mode**: the site is a
proportional copy of the frame, exact at its width. This is the usual case for a designer's site.

**Or is it a container design?** A design system or template built from components in a max-width
container, sized in a type scale that steps at breakpoints (Tailwind UI, Catalyst, a docs site, an
app) means **`static` mode**: rem values per band, nothing reads the window. **`range` mode** sits
between: each size runs linearly from its phone value to its desktop value. [modes.md](modes.md)
has the comparison, the measured fidelity and the cost of each.

**Who visits?** All three modes degrade safely in old browsers ([fallbacks.md](fallbacks.md)), so this
changes the styling choice more than the mode: Tailwind 4 is designed for Safari 16.4, Chrome 111 and
Firefox 128. A client whose audience keeps iPhones on iOS 15 or Macs on Catalina (Safari 15) is a
reason to prefer `css`, `scss` or `modules` over Tailwind 4.

Then the frame numbers ([frame.md](frame.md) §1): desktop frame width and height, phone frame width,
a tablet frame only if one was drawn, and where sizes stop growing (`growUntil`: the frame width by
default, or a wider screen such as 1920).

## 3. Initialise

```bash
npx fluid-design-cli@3 init                # on a terminal it asks for the frame and mode
npx fluid-design-cli@3 init --yes --frame 1680x1050 --phone 390 --mode frame
npx fluid-design-cli@3 init --yes --frame 1440x900 --phone 402 --tablet 834@640 --grow-until 1920
npx fluid-design-cli@3 init --yes --styling tailwind --framework next --zoom
```

`init` writes `fluid.config.json` with ten starter tokens (scaled to the frame width), generates the
output folder, adds it to `.prettierignore` when Prettier is installed, and prints the import. Flags
override detection: `--mode`, `--frame WxH`, `--phone`, `--tablet WIDTH@FROM`, `--desktop-from`,
`--root`, `--grow-until frame|none|<px>`, `--styling`, `--framework`, `--out`, `--tokens <dtcg.json>`,
`--zoom`, `--no-fit`, `--force`. It also adds a `fluid` script to `package.json` (never replacing one), so the team and CI run
`npm run fluid -- check` without the skill installed.

## 4. Enter the sizes

Replace the starter tokens with the design's own sizes, one per distinct size the designer used:

```bash
fluid add text-hero 120/48 --role display      # desktop/phone, as drawn
fluid add text-body 18/16                      # text-* defaults to role copy
fluid add space-section 160/72                 # anything else defaults to role space
fluid add space-card 40/24/32                  # with a tablet frame: desktop/phone/tablet
```

A project with DTCG token files (`tokens/*.tokens.json`) keeps its sizes there: `fluid init` finds
the files that hold fluid tokens and makes them the source, and `fluid add` writes into them
([tokens.md](tokens.md) §4). A design-token export works the same way: point `source` at it.
Name tokens by what they are for (`text-hero`, `space-section`), not by their size: the size changes
per band, the name does not.

## 5. Wire and check

1. Import `fluid.css` once, globally: [stack-html.md](stack-html.md), [stack-astro.md](stack-astro.md),
   [stack-next.md](stack-next.md). With Tailwind, import `tailwind.css` instead ([styling.md](styling.md)).
2. Use the tokens: `font-size: var(--text-body)`, `padding-block: var(--space-section)`, or the
   styling's helpers ([styling.md](styling.md)).
3. Put `data-fluid-fit` on a hero or pinned stage that must stay one screen ([fit.md](fit.md)).
4. Run `fluid explain 1420x888` to see the sizes on a laptop, `fluid check` for the config, the
   generated files and the source rules, and `fluid verify <url>` against the running site
   ([verification.md](verification.md)).
