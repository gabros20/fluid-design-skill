# Storyboard — the fluid-design hero (v3)

1280×720 · 30 fps · two renders (`hero-light`, `hero-dark`) · loops.

The sketch an expert draws to explain fluid-design 3: the designer draws on one frame; its size goes
into `fluid.config.json`; every size they used goes in as drawn and becomes a token; the page is a
proportional copy of the frame on every laptop, type keeping more of its size; sizes hold past the
frame; a marked hero fits one screen; old browsers keep the layer before; the same tokens in every
stack; one command sets it up.

Every scene is **animate IN → HOLD still → fade OUT** (`dur = in-end + hold + fade`, fade 15
frames; 21 on the last scene). Holds are sized to the text read aloud. Scenes play back to back
(`<Series>`); each starts and ends on the bare page background, so the loop seam (last frame →
frame 0) is two identical empty frames.

Every number on screen comes from `node skills/fluid-design/bin/fluid explain <W>x<H>
--config skills/fluid-design/assets/fluid.config.json` (frame mode, frame 1680×1050, phone 390), run
from the repository root, or from the pack's generated output and printed lines. The morphs in
between are computed from the same model (`src/lib.tsx`: one drawn px = `min(1, W/1680)`, and inside
`[data-fluid-fit]` also `≤ H/1050`; a type role keeps `1 − d·(1 − r)` with display d = 0.62 and copy
d = 0.33), so every ticking readout lands exactly on the `explain` value at each hold.

The diagram vocabulary is one "mini page" drawn to scale on the 1680×1050 frame inside a browser
window: a header, a one-screen hero (headline at `text-display` 96, copy bars at `text-body` 18, an
accent button, a stat row, an illustration panel) and the next section. It is laid out in drawn px
and rendered with the ratios, so what moves on screen is what `fluid.css` does.

| # | Scene | What the viewer sees | Numbers and their source | Frames (in → hold → fade) |
|---|---|---|---|---|
| 1 | **The design frame** | "Your designer draws on one frame." · "Read its size off the design file. 1680×1050 is only the default." A dotted design-app canvas with a `Desktop · 1680 × 1050` frame and a `Phone · 390` frame. The numbers lift off the labels into a `fluid.config.json` card (`"frame": { "width": 1680, "height": 1050 }`, `"phone": { "width": 390 }`, `"mode": "frame"`). A pointer drags the corner to 1440×900 and the config follows. "1680, 1440, 1920… whatever your designer draws on." | the default config (`skills/fluid-design/assets/fluid.config.json`) | 230 → 2.6 s → 15 (323) |
| 2 | **Sizes go in as drawn** | `$ fluid add text-hero 120/48 --role display` and its printed line `✓ text-hero: display, 120 desktop / 48 phone`; a token table (`--text-hero` display 120/48, `--text-body` copy 18/16, `--space-section` space 160/72, `--space-gap` space 32/16); a stylesheet card using `var(--text-hero)`, `var(--space-section)` and `calc(24 * var(--fluid-k))`. | the `add` line captured from a real run on a copy of the default config; the other rows are the default config's tokens | 118 → 3.8 s → 15 (247) |
| 3 | **One page, every laptop** | A window morphs 1680×1050 → 1420×888 → 1280×800 with the mini page inside. Readouts: one drawn px, and `space-section` / `text-display` / `text-body` in px and % of drawn, with bars against the 100% line. "Type shrinks less than the layout." | `explain 1680x1050`: 1.000, 160.0 / 96.0 / 18.0, 100% · `explain 1420x888`: 0.845, 135.2 (85%) / 86.8 (90%) / 17.1 (95%) · `explain 1280x800`: 0.762, 121.9 (76%) / 81.8 (85%) / 16.6 (92%) | 192 → 3.4 s → 15 (309) |
| 4 | **Past the frame, sizes hold** | The window grows 1680×1050 → 2560×1440; the readouts stay at one drawn px 1.000, `text-display 96.0px · 100%`, `space-section 160.0px · 100%`. The page centres at 1680 and the margins (tinted) take the rest. A card: `"growUntil": "frame"` with `// or a width (1920), or "none"`. | `explain 2560x1440`: 1.000, "held (growUntil frame)", 96.0 / 160.0, 100%; `--fluid-page-max: 105rem` (1680) in the generated `fluid.css` | 134 → 3.4 s → 15 (251) |
| 5 | **A hero that is always one screen** | Two 1440×760 windows. `<section>`: one drawn px 0.857, the hero is 900px tall, a dashed box marks the 140px below the fold. `<section data-fluid-fit>`: the hero shrinks to the window, one drawn px 0.724, 760px, exactly one screen; the page outside still follows the width. | `explain 1440x760`: 0.857 and "The frame's height scales to 900.0px here, 140.0px more than the window" · `explain 1440x760 --fit`: 0.724 | 148 → 3.8 s → 15 (277) |
| 6 | **Old browsers get the layer before** | Three layers of `fluid.css`, each with its code: 1 · the drawn size per band, every browser (`:root { --text-hero: 7.5rem; }`); 2 · the fluid size where `min()` and `vw` work, missing in 0.35% of page views (`@supports (width: min(1px, 1vw)) { --text-hero: min(max(7.1429vw, 2.85rem + 4.4286vw), 7.5rem); }`); 3 · one-screen sections where `svh` works, missing in 1.49% (`@supports (height: 1svh) { --fluid-screen: 100svh; }` + the height arm). "Nothing collapses: no 16px headings, no lost padding." | the code is the generated `fluid.css` for the default config + `text-hero` 120/48 (desktop layer); the shares are caniuse-lite 1.0.30001835 (`references/fallbacks.md`) | 112 → 4.2 s → 15 (253) |
| 7 | **One set of tokens, every stack** | Framework chips HTML · Astro · Next.js, then four cards: CSS (`var(--text-hero)`, `var(--space-section)`), Sass (`@use '../styles/fluid';` `fluid.token(text-hero)`), CSS Modules (`var(--space-gap)`, `var(--text-title)`), Tailwind 4 (`text-hero`, `py-section`, `fluid-desktop:grid-cols-3`). | the generated `_index.scss` (`token()`) and `tailwind.css` (theme names, the `fluid-desktop` variant) | 74 → 3.8 s → 15 (203) |
| 8 | **Set up once** | A terminal: `$ npx fluid-design-cli@3 init` and the seven ✓ lines it prints in a Next + Tailwind 4 project (config, the five generated files, the `fluid` script). "then fluid add per size · fluid check in CI · fluid verify in Chromium, WebKit, Firefox". Wordmark `/fluid-design`. Fades to the bare background → loops to scene 1. | captured from `fluid init --yes` in a scratch project whose package.json lists next 16.5.3 and tailwindcss 4.3.5 | 120 → 3.6 s → 21 (249) |

Total: 2112 frames = 70.4 s (the durations live in `src/scenes.tsx`; `Root.tsx` sums them).

Poster (frame 712): the 1420×888 hold of scene 3 (scene 3 starts at frame 570). The laptop
window with `space-section 135.2px 85%`, `text-display 86.8px 90%`, `text-body 17.1px 95%` is
the single frame that states the idea: a proportional copy, with type keeping more of its size.
