// audit.mjs — the source rules: what in a project's own CSS breaks the scale, the fallbacks or a
// pinned scene. Each rule carries its reason; references/fallbacks.md and references/fit.md hold
// the long form.
//
//   RULES                       id → { level, why, fix }
//   auditText(text, file)       findings for one stylesheet (or the <style> blocks of a component)
//   auditDir(dir, { skip, known, lengths })  findings for every stylesheet and component under dir

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve as resolvePath, sep } from 'node:path'
import { cssDeclarations } from './css-scan.mjs'
import { isSkippedDir } from './skip-dirs.mjs'
import { SYSTEM_PROPS } from './spec.mjs'

export const RULES = {
  'unguarded-unit': {
    level: 'error',
    why: 'A custom property, or any declaration whose value has var(), is valid at parse time whatever it holds, so a browser without the unit keeps it, it wins the cascade, and it fails at computed-value time: the property inherits or takes its initial value (font-size 16px, padding 0), not an earlier declaration. Measured: Safari 15.3 collapses.',
    fix: 'Write the plain value outside, then put the declaration inside @supports (height: 1svh) (or the unit you use); for container units a size @container query also guards it.',
  },
  'unguarded-function': {
    level: 'warn',
    why: 'Same as unguarded-unit for min()/max()/clamp() in a custom property: browsers before 2020 (about 0.35% of use) drop the size to its initial value.',
    fix: 'Put the declaration inside @supports (width: min(1px, 1vw)), after a plain rem value outside it.',
  },
  'no-fallback': {
    level: 'warn',
    why: 'On a normal property an unknown unit drops the declaration, and the one before it wins. With nothing before it the property is unset in that browser.',
    fix: 'Write the plain value first: `min-height: 100vh; min-height: 100svh;`. If a minifier targets browsers that all have the unit (Lightning CSS, a browserslist), it may drop the first one: use @supports when the floor is below the build targets.',
  },
  'typed-attr': {
    level: 'warn',
    why: 'attr() with a type (type(<number>), a unit such as px or %) reached every engine only in December 2026: Chrome 133, Firefox 155, Safari 27.3. Every browser before them drops the declaration, and an @supports guard only hides it, so a focal point, a bar width or a ratio read this way is lost there.',
    fix: 'For a bounded set of values write a rule per value that sets a custom property (img[data-focus-x="37"] { --focus-x: 37% }) and read it with var(--focus-x, 50%); generate the rules. Inline style attributes need style-src \'unsafe-inline\'.',
  },
  'dvh-size': {
    level: 'warn',
    why: 'dvh changes while the iOS and Android toolbars slide, so everything sized by it reflows during scroll, and a pinned scene jumps.',
    fix: 'Use var(--fluid-screen) or svh for sizes; keep dvh for a full-screen overlay that must track the toolbar.',
  },
  'vh-without-svh': {
    level: 'warn',
    why: 'On iOS 100vh is the large viewport: the bottom of a one-screen section sits under the toolbar when the page loads.',
    fix: 'Follow it with an svh value (`min-height: 100vh; min-height: 100svh;`) or use var(--fluid-screen).',
  },
  'raw-font-size': {
    level: 'warn',
    why: 'A px or rem font size does not follow the frame: at 1420 it is 18% too large next to the scaled layout, and px ignores the reader\'s default font size.',
    fix: 'Read a token (font-size: var(--text-body)), or add one with `fluid add`.',
  },
  'length-times-length': {
    level: 'error',
    why: '--fluid-k and every generated token are lengths. calc() cannot multiply two lengths, so the whole declaration is invalid and dropped. A project\'s own unitless custom property (--ratio: 0.18) is a number and multiplies fine; it is not flagged.',
    fix: 'Multiply by a plain number: calc(12 * var(--fluid-k)).',
  },
  'unknown-fluid-prop': {
    level: 'error',
    why: 'fluid-design 3 defines only the --fluid-* properties listed in references/contract.md. An unknown one is undefined, so the declaration falls to its initial value.',
    fix: 'Use a token, or --fluid-k for a one-off drawn number. A v2 unit is mapped by `fluid migrate`.',
  },
  'v2-unit': {
    level: 'error',
    why: 'fluid-design 2\'s units (--fluid, --fluid-display, --fluid-ui …) do not exist in 3.',
    fix: 'Run `fluid migrate` for the mapping, then use the tokens.',
  },
  'container-units-root': {
    level: 'warn',
    why: 'Container units in a page-wide token have no container on :root and resolve against the viewport, and with them on every section and card the bench measured 3-5 times the resize cost and 2-3.5 times the first layout (references/performance.md).',
    fix: 'Keep cqi to a component inside a container; page tokens come from fluid.css.',
  },
  'env-no-fallback': {
    level: 'warn',
    why: 'env(safe-area-inset-*) without a second value is invalid in a browser without env(), which drops the declaration.',
    fix: 'Give it a fallback: env(safe-area-inset-bottom, 0px).',
  },
  'overflow-above-sticky': {
    level: 'error',
    why: 'overflow hidden, auto or scroll on a page wrapper (main, #__next, .wrapper …) makes it the scroll container for every sticky element inside: it never scrolls, so pinned scenes stop pinning.',
    fix: 'Use overflow-x: clip, which clips without making a scroll container.',
  },
  'overflow-on-body': {
    level: 'warn',
    why: 'body\'s overflow moves to the viewport only while html\'s is visible. Once html sets overflow too, body becomes a scroll container of its own and sticky pins inside it stop working.',
    fix: 'Clip with overflow-x: clip, or set overflow on html alone.',
  },
}

const NEW_UNITS = /(?<![\w-])-?\d*\.?\d+(svh|lvh|dvh|svw|lvw|dvw|svi|lvi|dvi|svb|lvb|dvb|svmin|svmax|lvmin|lvmax|dvmin|dvmax|cqi|cqb|cqw|cqh|cqmin|cqmax)\b/
const CQ = /(?<![\w-])-?\d*\.?\d+(cqi|cqb|cqw|cqh|cqmin|cqmax)\b/
const FUNCS = /\b(min|max|clamp)\(/
const V2 = /var\(--fluid(-(display|copy|ui|chrome|text-\w+|z|space))?\)/
const FONT_LITERAL = /^\s*-?\d*\.?\d+(px|rem)\s*(!important)?\s*$/
const WRAPPERS = /^(main|#__next|#root|#app|#___gatsby|\.app|\.page|\.wrapper|\.site|\.layout)$/

/** Behind @supports for the feature: `not` and `or` conditions do not guarantee it. */
const guardedBy = (d, test) => d.atRules.some((a) => a.name === 'supports' && !/\b(not|or)\b/i.test(a.params) && test.test(a.params))
/** A size @container query only applies where container units exist (Chrome 105, Safari 16, Firefox 110). */
const inSizeContainer = (d) => d.atRules.some((a) => a.name === 'container' && /width|height|inline-size|block-size/.test(a.params))
/** Generated lengths: the system properties and, with a project, every token name. */
const LENGTH_PROPS = ['fluid-k', 'fluid-screen', 'fluid-page-max', 'fluid-gutter']
/** Features every browser shipped after the small, large and dynamic viewport units and container
 * units (Chrome 108, Safari 16, Firefox 110): a block behind one of them can use those units freely.
 * Scroll-driven animations: Chrome 115, Safari 26. Anchor positioning: Chrome 125, Safari 26. */
const LATER_FEATURE = /animation-timeline|view-timeline|scroll-timeline|anchor-name|position-anchor/
/** attr() with a type: type(<syntax>), a unit or %, or raw-string. Plain attr(name) in content works everywhere. */
const TYPED_ATTR = /attr\(\s*[\w-]+\s+(type\(|raw-string\b|%|[a-z]+\s*[,)])/i
const LENGTH = String.raw`\d*\.?\d+(?:px|rem|em|vw|vh|vi|vb|svh|lvh|dvh|cqi|cqw|cqh|cqb|%)`
const lengthTimesVar = new RegExp(String.raw`${LENGTH}\s*\*\s*var\(--([\w-]+)|var\(--([\w-]+)\)\s*\*\s*${LENGTH}`, 'g')

function lineOf(text, index) {
  let n = 1
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) n++
  return n
}

/** The <style> blocks of a component (.astro, .vue, .svelte, .html), with their line offsets. */
function styleBlocks(text) {
  const out = []
  for (const m of text.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)) {
    const start = m.index + m[0].indexOf('>') + 1
    out.push({ css: m[2], line: lineOf(text, start) - 1, scss: /lang=["']s[ac]ss/.test(m[1]) })
  }
  return out
}

/** Findings for one stylesheet. `opts.tokens` (names with prefix) lets unknown-fluid-prop accept
 * a project's own --fluid-* token names when the prefix is fluid-. */
export function auditCss(css, file, { scss = /\.s[ac]ss$/.test(file), lineOffset = 0, known = new Set(), lengths = new Set() } = {}) {
  const out = []
  const isLength = (name) => LENGTH_PROPS.includes(name) || known.has(name) || lengths.has(name)
  const add = (rule, d, detail) => out.push({ rule, level: RULES[rule].level, file, line: d.line + lineOffset, detail })
  let decls
  try {
    decls = cssDeclarations(css, { file, scss })
  } catch {
    return out
  }
  const ruleKey = (d) => `${d.atRules.map((a) => `${a.name} ${a.params}`).join('|')}>${d.selectorList.join(',')}`
  const byRule = new Map()
  for (const d of decls) {
    const k = ruleKey(d)
    if (!byRule.has(k)) byRule.set(k, [])
    byRule.get(k).push(d)
  }
  for (const d of decls) {
    const v = d.value
    const custom = d.name.startsWith('--')
    const sameRule = byRule.get(ruleKey(d))
    const earlier = sameRule.filter((x) => x.name === d.name && x.index < d.index)
    const later = sameRule.filter((x) => x.name === d.name && x.index > d.index)
    // A var() defers validation to computed-value time, as a custom property does: an earlier declaration cannot rescue it.
    const deferred = custom || /var\(/.test(v)
    const unitGuarded = guardedBy(d, /svh|lvh|dvh|svw|dvw|lvw|cq|container|\d(sv|lv|dv)/) || guardedBy(d, LATER_FEATURE) || (CQ.test(v) && !/(?<![\w-])\d*\.?\d+[sld]v/.test(v) && inSizeContainer(d))
    if (deferred && NEW_UNITS.test(v) && !unitGuarded) add('unguarded-unit', d, `${d.name}: ${v.trim()}`)
    else if (custom && FUNCS.test(v) && !guardedBy(d, /min\(|max\(|clamp\(/)) add('unguarded-function', d, `${d.name}: ${v.trim()}`)
    if (!deferred && NEW_UNITS.test(v) && !earlier.length && !guardedBy(d, /./) && !(CQ.test(v) && inSizeContainer(d))) add('no-fallback', d, `${d.name}: ${v.trim()}`)
    if (!custom && /(?<![\w-])\d*\.?\d+dvh\b/.test(v) && /height|top|bottom|inset|font|margin|padding|gap|size/.test(d.name)) add('dvh-size', d, `${d.name}: ${v.trim()}`)
    if (!custom && /^(min-|max-)?height$/.test(d.name) && /(?<![\w.-])100vh\b/.test(v) && !later.some((x) => /svh|dvh|lvh|--fluid-screen/.test(x.value))) add('vh-without-svh', d, `${d.name}: ${v.trim()}`)
    if (d.name === 'font-size' && FONT_LITERAL.test(v) && !/^\s*0/.test(v)) add('raw-font-size', d, `font-size: ${v.trim()}`)
    if ([...v.matchAll(lengthTimesVar)].some((m) => isLength(m[1] ?? m[2]))) add('length-times-length', d, `${d.name}: ${v.trim()}`)
    if (TYPED_ATTR.test(v)) add('typed-attr', d, `${d.name}: ${v.trim()}`)
    if (V2.test(v)) add('v2-unit', d, `${d.name}: ${v.trim()}`)
    else {
      for (const m of v.matchAll(/var\(\s*--fluid-([\w-]+)/g)) {
        const name = `fluid-${m[1]}`
        if (!SYSTEM_PROPS.includes(name) && !known.has(name)) add('unknown-fluid-prop', d, `--${name}`)
      }
    }
    if (custom && CQ.test(v) && d.selectorList.some((s) => /^(:root|html)$/.test(s.trim()))) add('container-units-root', d, `${d.name}: ${v.trim()}`)
    if (/env\(\s*safe-area-inset-[\w-]+\s*\)/.test(v)) add('env-no-fallback', d, `${d.name}: ${v.trim()}`)
    if (/^overflow(-x|-y)?$/.test(d.name) && /\b(hidden|auto|scroll)\b/.test(v)) {
      const where = `${d.selectorList.join(', ')} { ${d.name}: ${v.trim()} }`
      if (d.selectorList.some((s) => WRAPPERS.test(s.trim()))) add('overflow-above-sticky', d, where)
      else if (d.selectorList.some((s) => s.trim() === 'body')) add('overflow-on-body', d, where)
    }
  }
  return out
}

export function auditText(text, file, opts = {}) {
  if (/\.(css|s[ac]ss)$/.test(file)) return auditCss(text, file, opts)
  return styleBlocks(text).flatMap((b) => auditCss(b.css, file, { ...opts, scss: b.scss, lineOffset: b.line }))
}

const FILES = /\.(css|scss|sass|astro|vue|svelte|html)$/

/** Every finding under `dir`, skipping dependencies, build output, agent folders and `skip`
 * (the generated folder). Paths in findings are relative to `dir`. */
export function auditDir(dir, { skip = [], known = new Set(), lengths = new Set() } = {}) {
  const root = resolvePath(dir)
  const skipAbs = skip.map((s) => resolvePath(s))
  const out = []
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const abs = join(d, name)
      let st
      try {
        st = statSync(abs)
      } catch {
        continue
      }
      if (st.isDirectory()) {
        if (!isSkippedDir(name, abs) && !skipAbs.some((s) => abs === s || abs.startsWith(s + sep))) walk(abs)
      } else if (FILES.test(name) && st.size < 2_000_000) {
        out.push(...auditText(readFileSync(abs, 'utf8'), relative(root, abs).split(sep).join('/'), { known, lengths }))
      }
    }
  }
  walk(root)
  return out
}
