<!-- fluid-design 3.0.0 · GENERATED from fluid.config.json (frame mode, frame 1680×1050, phone 390) — do not edit. Run `fluid generate`. -->

# fluid-design output

Mode **frame**: every size is proportional to the 1680×1050 desktop frame and exact at its width, held above 1680px; the 390 phone design scales between 0.82× and 1.3×.

## Use it

1. Import `fluid.css` once, globally:

```
<link rel="stylesheet" href="/engine/fluid.css">   <!-- in <head>, before your own CSS -->
```

2. Read the tokens in any stylesheet: `font-size: var(--text-display);`. Band media queries: `@media (min-width: 1024px)`.
3. A section that must stay one screen (a hero, a pinned scene's stage): `data-fluid-fit` on it, `min-height: var(--fluid-screen)`.

## Tokens

| Token | Role | Desktop | Phone |
|---|---|---|---|
| `--text-display` | display | 80 | 40 |
| `--text-heading` | display | 48 | 28 |
| `--text-stat` | display | 56 | 32 |
| `--text-title` | copy | 24 | 19 |
| `--text-lead` | copy | 20 | 16 |
| `--text-body` | copy | 18 | 15 |
| `--text-small` | copy | 14 | 12 |
| `--space-section` | space | 140 | 56 |
| `--space-block` | space | 56 | 24 |
| `--space-gap` | space | 28 | 16 |
| `--space-card` | space | 36 | 24 |
| `--fluid-gutter` | space | 80 | 20 |

Also: `--fluid-k` (one drawn px), `--fluid-screen` (the frame's height at the current scale; one
screen inside `[data-fluid-fit]`), `--fluid-page-max`, and `.fluid-page`.

Every file here is generated: change `fluid.config.json` and run `fluid generate`.
