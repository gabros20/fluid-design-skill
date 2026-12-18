# The frame: entering the design's numbers

Purpose: How to read the frame and the sizes off a design file and put them in `fluid.config.json`, and what every frame number changes.
Read when: Setting up from a Figma (or Sketch, Penpot) file, the designer changed a frame, the site's sizes do not match the file, or deciding where sizes stop growing.
Skip when: Choosing between modes ([modes.md](modes.md)), or the numbers are in and the task is a section.
Inputs: The design file, or the designer's spec of frames and sizes.
Produces: `frame`, `phone`, `tablet`, `desktopFrom`, `growUntil`, `rootFontSize`, `phoneScale` and `roles` set, and the tokens entered.

## Contents

- [1. Read the frames](#1-read-the-frames)
- [2. Where sizes stop growing](#2-where-sizes-stop-growing)
- [3. Read the sizes](#3-read-the-sizes)
- [4. Damping and the phone limits](#4-damping-and-the-phone-limits)
- [5. Checking against the file](#5-checking-against-the-file)

## 1. Read the frames

In Figma, select the desktop frame and read W and H in the right panel; the same for the phone frame.

| Config | From the file | Default | Notes |
|---|---|---|---|
| `frame.width` | desktop frame W | 1680 | 1440 and 1920 are common too. The site is exact at this window width. |
| `frame.height` | desktop frame H, or the visible part a hero is drawn for | 1050 | Only the height arm reads it: a `[data-fluid-fit]` section drawn this tall fits the window. For a long scrolling frame use the hero's height (often W × 0.625). |
| `phone.width` | phone frame W | 390 | 402 for an iPhone 16 Pro frame, 375 for older files. |
| `tablet` | a tablet frame, only if drawn | absent | `{ "width": 834, "from": 640 }`: the frame width, and the window width its band starts at. |
| `desktopFrom` | where the desktop design should take over | 1024 | At most `frame.width`. Below it the phone (or tablet) design runs. |
| `rootFontSize` | the px of 1rem in the file | 16 | Figma uses 16. Sizes are emitted in rem against it. |

```bash
fluid init --frame 1440x900 --phone 402 --tablet 834@640
```

Without a tablet frame, the phone design runs from 0 to `desktopFrom`, growing with the window until
it reaches `phoneScale.max` (1.3×) and then holding. That is usually right: a portrait tablet shows
the phone layout, roomier. Add a tablet frame only when the designer drew one, and give tokens a
third size where it differs (`fluid add space-card 40/24/32`).

## 2. Where sizes stop growing

Above the frame width, `frame` mode holds every size at its drawn value by default (`"growUntil":
"frame"`). The page container (`.fluid-page`) stops at the same width, so on a 2560 monitor the
composition sits centred at its drawn size with margins either side.

| `growUntil` | Effect | Use when |
|---|---|---|
| `"frame"` | exact at the frame width, held above | the default: the designer drew the largest size they meant |
| a number, e.g. `1920` | keeps scaling up to that window width (at 1920, a 1680 frame renders at 114%), then holds | the design should fill a full-HD screen; a common pick for 1440 frames |
| `"none"` | never stops | kiosks and installations at a known size |

Change it in the config (`"growUntil": 1920`) or at init (`--grow-until 1920`), then
`fluid generate`. It must be at least `frame.width`.

## 3. Read the sizes

Every size the designer used becomes one token, with its desktop and phone value in px as drawn:

```json
"tokens": {
  "text-hero":     { "role": "display", "desktop": 120, "phone": 48 },
  "text-body":     { "role": "copy",    "desktop": 18,  "phone": 16 },
  "space-section": { "role": "space",   "desktop": 160, "phone": 72 }
}
```

- Font sizes: Figma's text panel. Line height and letter spacing stay unitless or in `em` in CSS, so
  they follow the font size ([tokens.md](tokens.md) §3).
- Spacing: the gaps in auto layout, section padding, the grid's gutter. Group near-equal values
  (31, 32, 33 → 32): the designer meant one size.
- Widths and heights of things (a card, a media box): a `space` token when it repeats; otherwise
  `calc(N * var(--fluid-k))` for a one-off drawn number ([tokens.md](tokens.md) §2).
- The page gutter: `page.gutter` (`{ "desktop": 80, "phone": 20 }`) becomes `--fluid-gutter`.

Variables and styles exported from Figma as DTCG JSON can be the source directly: see
[tokens.md](tokens.md) §4.

## 4. Damping and the phone limits

`roles` sets how much of each size follows the window below the frame (1 = all, 0 = none, the rest
stays in rem):

```json
"roles": {
  "display": { "desktop": 0.62, "phone": 0.85 },
  "copy":    { "desktop": 0.33, "phone": 0.6 },
  "space":   { "desktop": 1,    "phone": 1 },
  "caption": { "desktop": 0.2,  "phone": 0.4 }
}
```

The defaults were tuned so that on a 1280–1440 laptop, headlines keep the composition while body
copy stays at least 15px. Lower a role's damping to hold text up more; raise it towards 1 for
lettering that is part of the composition. Add a role by name (`caption` above) and give tokens
`"role": "caption"`. `phoneScale` (`{ "min": 0.82, "max": 1.3 }`) bounds the phone design: 0.82 is
320/390, so the smallest phones still get the phone composition; 1.3 stops a 1000-wide portrait
tablet from blowing the phone design up past readable.

## 5. Checking against the file

```bash
fluid explain 1680x1050      # every token = its drawn desktop size (100%)
fluid explain 390x844        # every token = its drawn phone size
fluid explain 1420x888       # a common laptop: layout 85%, type 90–95%
fluid explain 1440x760 --fit # a short window inside [data-fluid-fit]
```

Then compare the running page at the frame size with the file, side by side: with the same window
width, positions and line breaks should match. A mismatch is almost always a size written outside
the tokens (`fluid audit` lists raw font sizes) or a frame number read off the wrong frame.
