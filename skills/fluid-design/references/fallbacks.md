# Fallbacks: CSS that holds in browsers without a feature

Purpose: The rules that keep a page intact when a browser lacks a CSS feature, how `fluid.css` is layered by them, and how to apply them to a project's own CSS.
Read when: Writing CSS with newer units or functions (svh, clamp, min, container units), supporting older devices, a page collapses in an old Safari, choosing a styling for an audience with old browsers, or reviewing `fluid audit` findings.
Skip when: The task touches no CSS feature newer than 2020 and no old-device audience.
Inputs: The CSS in question, the audience's browsers.
Produces: CSS whose every new feature has a working older path, and a tested claim of what an old browser shows.

## Contents

- [1. How each mechanism falls back](#1-how-each-mechanism-falls-back)
- [2. The rules](#2-the-rules)
- [3. How fluid.css is layered](#3-how-fluidcss-is-layered)
- [4. Support today](#4-support-today)
- [5. Testing a fallback](#5-testing-a-fallback)

## 1. How each mechanism falls back

| Written as | In a browser without the feature | Measured |
|---|---|---|
| A normal property after an older one: `min-height: 100vh; min-height: 100svh;` | the second is dropped at parse time, the first wins | works, unless a minifier drops the first (below) |
| A normal property with `var()` after an older one: `font-size: var(--step-2); font-size: min(10cqi, var(--step-3));` | a `var()` defers validation, so the second is kept at parse time and wins the cascade; it fails at computed-value time and the property inherits or takes its initial value | **collapses** |
| A custom property: `--h: 100svh;` | kept (a custom property accepts any text), then invalid where used: the property falls to its **initial** value | **collapses**: font-size 16px, padding 0 |
| A custom property with an earlier one: `--h: 100vh; --h: 100svh;` | the second wins at parse time, same collapse | **collapses** |
| `var(--h, 100vh)` | the fallback is used only when `--h` is undefined, not when its value is invalid | **collapses** |
| Inside `@supports (height: 1svh) { … }` | the block is skipped, earlier values stay | works |
| Inside `@supports (animation-timeline: view()) { … }` (or anchor positioning) | every browser with the feature has svh, lvh, dvh and container units, so the block may use them; the audit accepts it as a guard | works |
| `@container (…) { … }` | the at-rule is dropped, the base styles stay | works |
| `@property` | the property is unregistered; tokens still work, as text | works |
| Typed `attr()`: `calc(attr(data-x type(<number>), 50) * 1%)`, `attr(data-w px)` | the declaration is dropped; inside `@supports` the block is skipped, so the value is never applied | **missing**: Chrome 133, Firefox 155, Safari 27.3 only |
| `@layer` (Safari before 15.4) | every rule inside a layer is dropped | **breaks**: keep sizing CSS out of layers, or accept the floor |

The collapses were measured in Chromium, Firefox and WebKit by renaming units the engines do not know
(the method in §5). They are why a token, or any value with `var()`, must never hold a new unit
without a guard.

**Minifiers.** Lightning CSS (Vite, Astro) and cssnano with a browserslist remove the first of a
same-rule pair when every build target has the second: `min-height: 100vh; min-height: 100svh;`
becomes `min-height: 100svh`. When the project's floor is below its build targets, put the new value in
`@supports` instead; a guarded block is never merged away. Check the built CSS, not the source.

## 2. The rules

1. **Guard custom properties and anything with `var()`.** A custom property holding `svh`, `lvh`,
   `dvh`, container units, or `min()`/`max()`/`clamp()`, and any declaration that mixes `var()` with
   one of those units, goes inside `@supports` for that feature, after a plain value outside it. For
   container units a size `@container` query is a guard too: it applies only where the units exist.
   `fluid audit` rules `unguarded-unit` (error) and `unguarded-function` (warning).
2. **Old value first on plain normal properties.** `min-height: 100vh; min-height: 100svh;` works when
   the value has no `var()` and the minifier keeps both (above). Rule `no-fallback` flags a new unit
   with nothing before it.
3. **Base layout outside the query.** Write the one-column (or simplest) layout plain; put the
   enhancement in `@container` or `@supports`. An old browser gets the base, not nothing.
4. **Give `env()` a fallback.** `env(safe-area-inset-bottom, 0px)` (rule `env-no-fallback`).
5. **Never depend on a registration.** Register lengths with `@property` for speed, never so that
   something works: unregistered, it must still render.
6. **Don't read sizes or positions from attributes with typed `attr()`** (rule `typed-attr`). For a
   bounded set of values (a focal point in whole percents, a span of 1–12) generate one rule per value
   that sets a custom property, and read that: `img[data-focus-x="37"] { --focus-x: 37%; }` with
   `object-position: var(--focus-x, 50%) var(--focus-y, 50%)`. 101 values per axis come to about
   0.4 KB compressed, work in every browser, and need no inline `style` (which a strict CSP blocks).
7. **Test the old path** (§5), and keep one supported browser floor per project in the README.

## 3. How fluid.css is layered

`fluid.css` follows the rules, so each browser stops at the last layer it understands:

1. **Static sizes**: every token as its drawn size in rem, phone then desktop by media query.
   Understood by every browser in use.
2. **Fluid sizes**, inside `@supports (width: min(1px, 1vw))`: the mode's formulas. Browsers from
   2020 on (Safari 13.1, Chrome 79, Firefox 75).
3. **`--fluid-screen` as `100svh`**, inside `@supports (height: 1svh)`, over a `100vh` default.
4. **The height arm**, inside both guards and the desktop media query.
5. **`.fluid-page`**: plain properties only (`margin-left/right: auto`, not `margin-inline`).

The `@property` registrations sit on top; without them (Safari before 16.4, Firefox before 128) the
tokens are unregistered and render the same. The zoom runtime falls back from adopted stylesheets to
a style attribute. `fluid.css` uses no `@layer`, no nesting, no `:has()` and no container queries, so
the static layer reaches browsers from 2015.

What an old browser shows: Safari 13–15.3 gets the fluid sizes with `100vh` screens; anything before
2020 gets the drawn sizes per band, as a `static` site. Nothing collapses.

## 4. Support today

Global share of page views without the feature (caniuse-lite 1.0.30001835, December 2026; `@property`
summed from the browser floors, as caniuse has no entry for it):

| Feature | Missing in | Share without |
|---|---|---|
| `min()`, `max()`, `clamp()` | Safari < 13.1, Chrome < 79 | 0.35% |
| `@layer` | Safari < 15.4, Chrome < 99 | 0.5% |
| `svh`/`lvh`/`dvh`, container queries, media range syntax | Safari < 15.4 / 16, Chrome < 108 / 105 | 1.5% |
| `@property` | Safari < 16.4, Firefox < 128 | 3% |
| Typed `attr()` | Safari < 27.3, Firefox < 155, Chrome < 133 | Baseline only since December 2026; iPhones not on iOS 27.3 lack it |

Those shares concentrate on devices that cannot update: iPhone 6s, 7 and SE (1st) stop at iOS 15
(Safari 15); Macs on Catalina stop at Safari 15.6 and on Big Sur at 16.6; Windows 7 and 8 stop at
Chrome 109 and Firefox ESR 115. A client whose audience skews older (public sector, healthcare,
regional retail) sees several times the global share.

Tailwind CSS 4 is designed for Safari 16.4, Chrome 111 and Firefox 128 and relies on `@layer`; 4.1
added fallbacks so older browsers render a usable page, but not every utility. Where the floor
matters, prefer the `css`, `scss` or `modules` styling ([styling.md](styling.md)), whose output
follows these rules end to end.

## 5. Testing a fallback

Simulate a browser without a feature in today's engines by renaming what it lacks, so the real parser
takes the real path:

- no `min()`: replace `@supports (width: min(1px, 1vw))` with `@supports (width: zmin(1px, 1vw))`
- no `svh`: replace `(height: 1svh)` with `(height: 1zvh)`, and `100svh` with `100zvh`
- no `@property`: delete the `@property` lines
- no container queries: rename `@container` to `@zcontainer`

`fluid verify <url> --checks fallback` removes every `@supports` rule through the CSSOM and checks
each token lands on its static size. The repository's `tests/browser/fallback.test.mjs` runs all the
renames above in three engines and asserts that headings, copy, padding and the hero keep their
size, plus a control that shows the unguarded collapse.

A site can run the same check on its built CSS in one browser: delete every `@supports` rule that
tests a unit or colour function, every size `@container` rule and every `@property` through the CSSOM,
then assert headings keep a sane size, text keeps its contrast and nothing scrolls sideways. That
catches a missing base. It cannot catch a deferred `var()` value, because today's engine knows the
unit: the audit's `unguarded-unit` rule is what catches that.
