# Migration: from fluid-design 2, and from hand-written sizes

Purpose: Moving a fluid-design 2 project to 3 with `fluid migrate`, moving a project's own token pipeline onto fluid-design, and converting a site whose sizes are hand-written (px, rem, clamp(), vw) onto tokens.
Read when: `fluid check` says the config is not version 3 or notes min/max tokens, the project uses `--fluid`, `--fluid-display` or other v2 units, it has its own script that writes fluid sizes from token files, or an existing site is being converted.
Skip when: A new project ([start.md](start.md)).
Inputs: The project, its old config if any, its stylesheets.
Produces: A version 3 config, the unit uses rewritten or listed, and a plan for the rest.

## Contents

- [1. What changed in 3](#1-what-changed-in-3)
- [2. fluid migrate](#2-fluid-migrate)
- [3. After the migration](#3-after-the-migration)
- [4. Converting hand-written sizes](#4-converting-hand-written-sizes)
- [5. A project with its own token script](#5-a-project-with-its-own-token-script)

## 1. What changed in 3

| v2 | v3 | Why |
|---|---|---|
| one unit, `--fluid`, multiplied by drawn numbers (`calc(64 * var(--fluid))`) | named tokens (`var(--space-block)`) and `--fluid-k` for one-offs | a token states intent and carries its phone size; the unit ignored the reader's font size and collapsed in Safari before 15.4 |
| desktop scaled by the tighter axis everywhere | width everywhere; the height only inside `[data-fluid-fit]` | a page-wide height dependency restyled everything on each toolbar change and shrank long pages on short windows |
| the frame was the screen it was composed for (1440×900) | the frame is the design file's frame (1680×1050 by default) | read off the file, no conversion |
| sizes grew past the frame, up to an optional ceiling setting | held at the frame by default (`growUntil`) | the designer drew the largest size they meant; a wider screen gets margins, not larger type |
| tablet and landscape bands scaling the phone design | the phone design up to `desktopFrom`, held at `phoneScale.max`; a tablet frame only if drawn | fewer bands, the same result on real devices |
| stylings `css`, `scss`, `tailwind`, `stylex`; a Vite integration | `css`, `scss`, `modules`, `tailwind`; frameworks `html`, `astro`, `next` | StyleX reads custom properties; the head script is per framework |
| generated `base.css` (reset, overflow guard) | none | a reset is the project's; an overflow guard on `html`/`body` broke sticky pins |

## 2. fluid migrate

```bash
fluid migrate            # prints the new config, notes, and every unit use with its rewrite
fluid migrate --write    # keeps the old config as fluid.config.v2.json, writes the new one, rewrites, generates
```

It reads the v2 config and the `--fluid-*` settings in your stylesheets, then:

- sets the frame from v2's base width and height, `growUntil: "none"` when v2 had no limit (so
  nothing shrinks on wide screens until you choose), and maps the styling and framework;
- rewrites `var(--fluid)`, `var(--fluid-ui)` and `var(--fluid-chrome)` to `var(--fluid-k)` (same
  meaning: one drawn px);
- lists every `calc(N * var(--fluid-<role>))` with a suggested `fluid add` command, because those
  become tokens and only you can name them.

Read every note it prints: each one is a behaviour that changed for that project.

## 3. After the migration

1. Run the suggested `fluid add` commands (rename the tokens by purpose), then replace each listed
   `calc()` with its token.
2. `fluid check` until it passes; `fluid audit` for the warnings.
3. Put `data-fluid-fit` on the sections that must stay one screen.
4. Remove v2's generated folder files that 3 no longer writes, and the old `base.css` import; keep
   your own reset.
5. Choose `growUntil` deliberately (`"frame"` is the v3 default).
6. `fluid verify` against the running site.

## 4. Converting hand-written sizes

For a site that has no fluid-design yet:

1. `fluid init` with the design file's frames ([start.md](start.md)).
2. `fluid audit src` lists raw font sizes, unguarded units and sticky blockers: the work list.
3. Collect the distinct sizes in the CSS (font sizes, section paddings, gaps) and map each to a
   drawn size from the design file; near-equal values are one token.
4. Convert route by route, most visited first. A `clamp()` written by hand becomes the token for the
   size it was aiming at.
5. Leave borders, hairlines and focus rings in px.
6. After each route, `fluid check` and a look at the windows in [verification.md](verification.md) §3.

## 5. A project with its own token script

A project that already turns DTCG files into CSS (a `scripts/tokens.ts`, Style Dictionary) keeps
its files and its script; fluid-design takes over the fluid sizes only:

1. `fluid init --mode range --frame <W>x<H> --phone <w>` with the script's two viewport widths as
   the frame and phone widths (the frame height only matters for the height arm). `init` finds the
   token files and makes them the source. `range` reproduces the script's `clamp()` exactly; check
   it with a diff of the two outputs before switching anything.
2. `fluid migrate --write` rewrites `min` / `max` tokens to `$value` + `phone`
   ([tokens.md](tokens.md) §4). The CSS does not change.
3. The script skips every token with `$extensions.fluid` and keeps everything else: colours,
   themes, contrast checks, fixed sizes, motion.
4. Import `fluid.css` where the script's CSS was imported. Component CSS keeps its `var()` names.
5. Run `fluid check` next to the script's own check in CI.

Two things to fix in the script's CSS on the way, both from [fallbacks.md](fallbacks.md): custom
properties on `:root` need no `@layer` (a browser without `@layer` drops the whole block, every
colour with it), and a `clamp()` written into a custom property needs a plain value before it behind
`@supports` (fluid.css does this for the sizes it now owns).

