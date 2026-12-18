// stacks.mjs — what each styling and script consumer gets on top of fluid.css:
//
//   _index.scss     token() with a compile-time check, k(), band mixins       (styling: scss)
//   tailwind.css    @theme inline mapping + band variants                     (styling: tailwind)
//   fluid.js/.d.ts  the frame numbers, the desktop query, px() and k()        (every styling)

import { stamp, cssName } from './css.mjs'
import { isType } from '../model.mjs'

const SYSTEM = { gutter: '--fluid-gutter', screen: '--fluid-screen', k: '--fluid-k' }
export const phoneQuery = (c) => `(max-width: ${c.desktopFrom - 0.02}px)`
export const desktopQuery = (c) => `(min-width: ${c.desktopFrom}px)`
export const tabletQuery = (c) => (c.tablet ? `(min-width: ${c.tablet.from}px) and (max-width: ${c.desktopFrom - 0.02}px)` : null)
const phoneOnlyQuery = (c) => (c.tablet ? `(max-width: ${c.tablet.from - 0.02}px)` : phoneQuery(c))

// ── Sass ───────────────────────────────────────────────────────────────────

export function scss(c, tokens) {
  const names = Object.keys(tokens)
  const map = names.map((n) => `  '${n}': (role: ${tokens[n].role}, desktop: ${tokens[n].desktop}, phone: ${tokens[n].phone}${tokens[n].tablet !== undefined ? `, tablet: ${tokens[n].tablet}` : ''}),`).join('\n')
  return `// ${stamp(c, tokens)}
// _index.scss — Sass helpers over the tokens in fluid.css. It writes no CSS: import fluid.css once,
// globally, and \`@use '<path>/fluid';\` (this folder) in any partial or module. The folder, not
// '<path>/fluid/fluid': Vite and Turbopack resolve that to fluid.css before a partial.
//
//   font-size: fluid.token(text-body);       var(--${c.output.prefix}text-body), and a compile error on a typo
//   margin-top: fluid.k(12);                 one drawn number that is not a token: 12 × --fluid-k
//   @include fluid.desktop { … }             the bands, at the same widths as fluid.css
//   @include fluid.phone { … }

@use 'sass:map';
@use 'sass:list';
@use 'sass:math';
@use 'sass:meta';

$prefix: '${c.output.prefix}';
$frame-width: ${c.frame.width};
$frame-height: ${c.frame.height};
$phone-width: ${c.phone.width};
$desktop-from: ${c.desktopFrom}px;
$tokens: (
${map}
);
$system: (gutter, screen, k);

/// A token as a custom property. Unknown names fail the build instead of rendering nothing.
@function token($name) {
  @if list.index($system, $name) {
    @return var(--fluid-#{$name});
  }
  @if not map.has-key($tokens, '#{$name}') {
    @error 'fluid: no token "#{$name}". Known: #{map.keys($tokens)}, #{$system}. Add it with \`fluid add\`.';
  }
  @return var(--#{$prefix}#{$name});
}

/// A drawn number that is not a token, scaled like one: k(12) is 12px on the frame.
@function k($n) {
  @if meta.type-of($n) != 'number' or not math.is-unitless($n) {
    @error 'fluid.k() takes the drawn number without a unit, got #{$n}';
  }
  @return calc(#{$n} * var(--fluid-k));
}

@mixin phone {
  @media ${phoneQuery(c)} {
    @content;
  }
}
${c.tablet ? `
@mixin phone-only {
  @media ${phoneOnlyQuery(c)} {
    @content;
  }
}

@mixin tablet {
  @media ${tabletQuery(c)} {
    @content;
  }
}
` : ''}
@mixin desktop {
  @media ${desktopQuery(c)} {
    @content;
  }
}
`
}

// ── Tailwind v4 ────────────────────────────────────────────────────────────

/** Theme names: display and copy roles are font sizes (`--text-*`), the rest spacing
 * (`--spacing-*`). A leading text-/space- group is dropped, so text-body becomes `text-body` and
 * space-section `p-section`. */
export function themeName(name, t) {
 const base = name.replace(/^(text|type|font|space|spacing)-/, '')
  return isType(name, t) ? `--text-${base}` : `--spacing-${base}`
}

export function tailwind(c, tokens) {
  const lines = Object.entries(tokens).map(([n, t]) => `  ${themeName(n, t)}: var(${cssName(c, n)});`)
  return `/* ${stamp(c, tokens)}
   tailwind.css — the tokens as Tailwind theme values. In your main stylesheet, after tailwindcss:

     @import "tailwindcss";
     @import "./fluid/tailwind.css";

   \`inline\` makes each utility write the var() itself (font-size: var(${cssName(c, Object.keys(tokens)[0] ?? 'text-body')})), so the
   value resolves where the element is — inside [data-fluid-fit] too. */

@import "./fluid.css";

@theme inline {
${lines.join('\n')}
  --spacing-fluid-gutter: var(--fluid-gutter);
  --spacing-fluid-screen: var(--fluid-screen);
}

/* The bands at the widths fluid.css uses. Tailwind's own sm/md/lg are a different set; mixing
   them is allowed, but a size that changes at 1024 should change with these. */
@custom-variant fluid-phone (@media ${phoneQuery(c)});
${c.tablet ? `@custom-variant fluid-phone-only (@media ${phoneOnlyQuery(c)});\n@custom-variant fluid-tablet (@media ${tabletQuery(c)});\n` : ''}@custom-variant fluid-desktop (@media ${desktopQuery(c)});
`
}

// ── JavaScript ─────────────────────────────────────────────────────────────

export function fluidJs(c, tokens) {
  const names = Object.keys(tokens)
  return `// ${stamp(c, tokens)}
// fluid.js — the frame numbers and the current sizes in px, for code that needs a number:
// a GSAP distance, a ScrollTrigger end, a canvas. CSS needs none of this.
//
//   import { px, k, DESKTOP_QUERY } from './fluid/fluid.js'
//   gsap.to(el, { x: () => k(240) })                 240 drawn px, re-read on refresh
//   const gap = px('space-gap', el)                  a token where el is (inside [data-fluid-fit]: the fit value)

export const MODE = '${c.mode}'
export const FRAME = Object.freeze({ width: ${c.frame.width}, height: ${c.frame.height} })
export const PHONE = Object.freeze({ width: ${c.phone.width} })
export const TABLET = ${c.tablet ? `Object.freeze({ width: ${c.tablet.width}, from: ${c.tablet.from} })` : 'null'}
export const DESKTOP_FROM = ${c.desktopFrom}
export const DESKTOP_QUERY = '${desktopQuery(c)}'
export const PHONE_QUERY = '${phoneQuery(c)}'
export const TOKENS = Object.freeze(${JSON.stringify(names)})

const PREFIX = '${c.output.prefix}'
/** @type {Record<string, string>} */
const SYSTEM = ${JSON.stringify(SYSTEM)}

/** @param {string} name */
function prop(name) {
  if (SYSTEM[name]) return SYSTEM[name]
  if (TOKENS.indexOf(name) < 0) throw new Error('fluid: no token "' + name + '" (known: ' + TOKENS.join(', ') + ', gutter, screen, k)')
  return '--' + PREFIX + name
}

/** A token's current value in px where \`el\` is (default: the root). The tokens are registered
 * lengths, so the computed value is already px; where @property is missing, a probe measures it.
 * @param {string} name @param {Element} [el] @returns {number} */
export function px(name, el) {
  const target = el || document.documentElement
  const p = prop(name)
  const v = getComputedStyle(target).getPropertyValue(p).trim()
  if (/^-?\\d*\\.?\\d+px$/.test(v)) return parseFloat(v)
  const probe = document.createElement('span')
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;margin-left:var(' + p + ')'
  target.appendChild(probe)
  const out = parseFloat(getComputedStyle(probe).marginLeft) || 0
  probe.remove()
  return out
}

/** \`n\` drawn px at the current scale: n × --fluid-k.
 * @param {number} n @param {Element} [el] @returns {number} */
export function k(n, el) {
  return n * px('k', el)
}
`
}

export function fluidDts(c, tokens) {
  const names = Object.keys(tokens)
  const union = names.length ? names.map((n) => `'${n}'`).join(' | ') : 'never'
  return `// ${stamp(c, tokens)}

export type FluidToken = ${union}
export type FluidName = FluidToken | 'gutter' | 'screen' | 'k'

export declare const MODE: 'frame' | 'range' | 'static'
export declare const FRAME: Readonly<{ width: number; height: number }>
export declare const PHONE: Readonly<{ width: number }>
export declare const TABLET: Readonly<{ width: number; from: number }> | null
export declare const DESKTOP_FROM: number
export declare const DESKTOP_QUERY: string
export declare const PHONE_QUERY: string
export declare const TOKENS: readonly FluidToken[]

/** A token's current value in px where \`el\` is (default: the root). */
export declare function px(name: FluidName, el?: Element): number
/** \`n\` drawn px at the current scale. */
export declare function k(n: number, el?: Element): number
`
}
