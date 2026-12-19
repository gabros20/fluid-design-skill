<!-- fluid-design 3.2.0 · GENERATED from fluid.config.json (frame mode, frame 1680×1050, phone 390) — do not edit. Run `fluid generate`. -->

# fluid-design output

Mode **frame**: every size is proportional to the 1680×1050 desktop frame and exact at its width, held above 1680px; the 390 phone design scales between 0.82× and 1.3×.

## Use it

1. Import `fluid.css` once, globally:

```
// app/layout.tsx
import './styles/fluid/fluid.css'   // adjust the path to output.dir
```

2. Import `tailwind.css` after `@import "tailwindcss";` (it imports `fluid.css`). Utilities: `text-display`, `text-heading`, `text-title`; `px-fluid-gutter`, `min-h-fluid-screen`; variants `fluid-phone:`, `fluid-desktop:`.
3. A section that must stay one screen (a hero, a pinned scene's stage): `data-fluid-fit` on it, `min-height: var(--fluid-screen)`.
4. Zoom: render the head script first in `<head>` (FluidHead.tsx).

## Tokens

| Token | Role | Desktop | Phone |
|---|---|---|---|
| `--fluid-text-display` | display | 96 | 44 |
| `--fluid-text-heading` | display | 64 | 34 |
| `--fluid-text-title` | copy | 32 | 24 |
| `--fluid-text-lead` | copy | 22 | 18 |
| `--fluid-text-body` | copy | 18 | 16 |
| `--fluid-text-small` | copy | 14 | 13 |
| `--fluid-space-section` | space | 160 | 72 |
| `--fluid-space-block` | space | 64 | 32 |
| `--fluid-space-gap` | space | 32 | 16 |
| `--fluid-space-stack` | space | 24 | 14 |
| `--fluid-gutter` | space | 80 | 20 |

Also: `--fluid-k` (one drawn px), `--fluid-screen` (the frame's height at the current scale; one
screen inside `[data-fluid-fit]`), `--fluid-page-max`, and `.fluid-page`.

Every file here is generated: change `fluid.config.json` and run `fluid generate`.
