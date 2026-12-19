<!-- fluid-design 3.2.0 · GENERATED from fluid.config.json (frame mode, frame 1680×1050, phone 390) — do not edit. Run `fluid generate`. -->

# fluid-design output

Mode **frame**: every size is proportional to the 1680×1050 desktop frame and exact at its width, held above 1680px; the 390 phone design scales between 0.82× and 1.3×.

## Use it

1. Import `fluid.css` once, globally:

```
---
import '../styles/fluid/fluid.css'   // in the layout every page uses (adjust the path)
---
```

2. `@use '<relative path to src/styles/fluid>' as fluid;` (the folder: Sass loads its `_index.scss`) then `font-size: fluid.token(text-display);`, `fluid.k(12)`, `@include fluid.desktop { … }`. Import `fluid.css` itself once, globally.
3. A section that must stay one screen (a hero, a pinned scene's stage): `data-fluid-fit` on it, `min-height: var(--fluid-screen)`.
4. Zoom: render the head script first in `<head>` (FluidHead.astro).

## Tokens

| Token | Role | Desktop | Phone |
|---|---|---|---|
| `--text-display` | display | 96 | 44 |
| `--text-heading` | display | 64 | 34 |
| `--text-title` | copy | 32 | 24 |
| `--text-lead` | copy | 22 | 18 |
| `--text-body` | copy | 18 | 16 |
| `--text-small` | copy | 14 | 13 |
| `--space-section` | space | 160 | 72 |
| `--space-block` | space | 64 | 32 |
| `--space-gap` | space | 32 | 16 |
| `--space-stack` | space | 24 | 14 |
| `--fluid-gutter` | space | 80 | 20 |

Also: `--fluid-k` (one drawn px), `--fluid-screen` (the frame's height at the current scale; one
screen inside `[data-fluid-fit]`), `--fluid-page-max`, and `.fluid-page`.

Every file here is generated: change `fluid.config.json` and run `fluid generate`.
