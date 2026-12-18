# Recipes

Common tasks, each with a prompt for an agent with the skill and the commands to do it by hand.

- [A Figma frame on every laptop](#a-figma-frame-on-every-laptop)
- [A hero that is always one screen](#a-hero-that-is-always-one-screen)
- [A pinned scroll scene that fits](#a-pinned-scroll-scene-that-fits)
- [Sizes from Figma variables](#sizes-from-figma-variables)
- [Grow to full HD, then stop](#grow-to-full-hd-then-stop)
- [A designed tablet](#a-designed-tablet)
- [Old iPads and Macs](#old-ipads-and-macs)
- [Text that grows with browser zoom](#text-that-grows-with-browser-zoom)
- [A component system that should not scale](#a-component-system-that-should-not-scale)
- [A site without Node](#a-site-without-node)
- [CI](#ci)
- [A change that does not show up](#a-change-that-does-not-show-up)
- [From fluid-design 2](#from-fluid-design-2)

## A figma frame on every laptop

> Use $fluid-design to size this site from our 1680x1050 Figma frame and 390 phone frame.

```bash
npx fluid-design-cli@3 init --yes --frame 1680x1050 --phone 390
npx fluid-design-cli@3 add text-hero 120/48 --role display   # one per size in the file
npx fluid-design-cli@3 explain 1420x888
```

## A hero that is always one screen

> Use $fluid-design to make the hero exactly one screen on short laptop windows.

```html
<section class="hero" data-fluid-fit>…</section>
```
```css
.hero { box-sizing: border-box; min-height: var(--fluid-screen); }
```

Check it with `fluid explain 1440x760 --fit`.

## A pinned scroll scene that fits

> Use $fluid-design to fit the acts inside our motion-pin stage on short windows.

Put `data-fluid-fit` on the `[data-pin-stage]`; the stage keeps its `100lvh` and sticky position, the
content inside is sized to the screen. Never add `overflow: hidden` or `transform` above it.

## Sizes from figma variables

> Use $fluid-design to use our exported DTCG tokens as the size source.

Add the phone size to each size token as `"$extensions": { "fluid": { "phone": "48px" } }`, then:

```json
"source": ["tokens/sizes.tokens.json"]
```

`fluid generate --watch` regenerates when the file changes.

## A project with its own token script

> Use $fluid-design to take over the fluid sizes our scripts/tokens.ts writes from tokens/*.tokens.json, without changing the look.

```bash
npx fluid-design-cli@3 init --yes --mode range --frame 1440x900 --phone 360   # the script's widths
npx fluid-design-cli@3 migrate --write   # min/max tokens become $value + phone; the CSS is the same
```

Then make the script skip tokens with `$extensions.fluid`, and import `fluid.css`.

## Grow to full HD, then stop

```json
"growUntil": 1920
```

A 1680 frame then renders at 114% on a 1920 screen, and holds there.

## A designed tablet

```bash
npx fluid-design-cli@3 init --yes --tablet 834@640
npx fluid-design-cli@3 add space-card 40/24/32       # desktop/phone/tablet
```

## Old iPads and Macs

> Use $fluid-design to find out why this section collapses in Safari 15 and make the CSS fall back safely.

```bash
npx fluid-design-cli@3 audit src     # unguarded-unit and unguarded-function are the usual causes
```

Move each flagged custom property behind `@supports`, after a plain value; prefer the CSS, Sass or
CSS Modules styling over Tailwind 4 for that audience.

## Text that grows with browser zoom

```json
"zoom": true
```

Then render the head file for your framework first in `<head>`: `zoom.classic.js`, `<FluidHead />`
(Astro) or `<FluidHead nonce={…} />` (Next).

## A component system that should not scale

```bash
npx fluid-design-cli@3 init --yes --mode static
```

The same token names, as rem values per band.

## A site without Node

Install the binary (`curl -fsSL https://raw.githubusercontent.com/gabros20/fluid-design-skill/main/install-cli.sh | sh`)
and run `fluid init --framework html --out static/fluid` in a Rails, Django, Laravel or Hugo project.

## CI

```yaml
- run: npm run fluid -- check
```

## A change that does not show up

```bash
npm run fluid -- generate --check
npm run fluid -- verify http://localhost:3000/ --checks build
```

## From fluid-design 2

```bash
npx fluid-design-cli@3 migrate          # read the notes
npx fluid-design-cli@3 migrate --write
```

Then the suggested `fluid add` commands, and `fluid check`.
