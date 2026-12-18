// css.mjs — fluid.css: the tokens as plain custom properties, in layers an older browser can
// stop at without anything collapsing (references/fallbacks.md):
//
//   1. static sizes      rem at the band media queries: every browser since 2015
//   2. fluid sizes       min()/max()/clamp() with vw, behind @supports (width: min(1px, 1vw))
//   3. --fluid-screen    svh behind @supports (height: 1svh)
//   4. the height arm    [data-fluid-fit], behind both
//   5. the page          .fluid-page
//
// Size tokens are registered as <length> (computed once on :root and inherited), which keeps the
// window dependency in one place: measured, a height-only resize then touches nothing, and
// main-thread animations that read a token sample faster (references/performance.md). A
// browser without @property reads them unregistered, which works the same. --fluid-screen is the
// exception: it follows the height, so it stays unregistered.

import { createHash } from 'node:crypto'
import { SKILL_VERSION } from '../spec.mjs'
import { bandsOf, css, growWidth, isType, kExpr, lin, screenExpr, staticExpr, tokenExpr } from '../model.mjs'

export const cssName = (c, name) => `--${c.output.prefix}${name}`

/** The gutter is a space token of fluid-design's own. */
export const gutterToken = (c) => ({ role: 'space', desktop: c.page.gutter.desktop, phone: c.page.gutter.phone })

/** A short hash of everything that decides the output: `--fluid-build` carries it, so `fluid
 * verify` can tell a served stylesheet is current. */
export function buildId(c, tokens) {
  const h = createHash('sha256').update(JSON.stringify({ c: { ...c, output: { ...c.output, dir: '' } }, tokens })).digest('hex').slice(0, 8)
  return `${SKILL_VERSION}+${h}`
}

export function stamp(c, tokens) {
  return `fluid-design ${SKILL_VERSION} · GENERATED from fluid.config.json (${c.mode} mode, frame ${c.frame.width}×${c.frame.height}, phone ${c.phone.width}) — do not edit. Run \`fluid generate\`.`
}

const scale = (e, f) => (e.k === 'lin' ? lin({ rem: e.rem * f, vw: e.vw * f, svh: e.svh * f }) : { ...e, args: e.args.map((a) => scale(a, f)) })

/** --fluid-k in the ×1000 form: Firefox keeps lengths in 1/60 px steps and rounds min()/max()
 * results to them; on a unit near 1px that error would be multiplied by every drawn number.
 * Comparing lengths 1000 times larger and dividing once leaves 1/60000 px. */
const kCss = (c, band, opts) => `calc(${css(scale(kExpr(c, band, opts), 1000))} / 1000)`

const block = (sel, lines, indent = '') => `${indent}${sel} {\n${lines.map((l) => `${indent}  ${l}`).join('\n')}\n${indent}}`
const media = (from, inner) => `@media (min-width: ${from}px) {\n${inner.replace(/^/gm, '  ')}\n}`

export function fluidCss(c, tokens) {
  const all = Object.entries(tokens)
  const gutter = gutterToken(c)
  const bands = bandsOf(c)
  const z = {}
  const zt = (n, t) => ({ zoom: c.zoom && isType(n, t) })
  const R = c.rootFontSize
  const G = growWidth(c)
  const pageMax = c.mode === 'frame' ? (G === Infinity ? 'none' : `${+(G / R).toFixed(4)}rem`) : `${+(c.frame.width / R).toFixed(4)}rem`
  // --fluid-screen stays unregistered: it holds svh, and a registered inherited length that follows the
  // height would restyle every element on each height change. Unregistered, it is text until used.
  const registered = [...all.map(([n]) => cssName(c, n)), '--fluid-gutter', '--fluid-k']

  const out = [`/* ${stamp(c, tokens)}
   Import once, globally. Components read the tokens (font-size: var(${cssName(c, all[0]?.[0] ?? 'text-body')})); they never
   restate a size. Inside [data-fluid-fit] the sizes also fit the window height. */`]

  out.push(registered.map((n) => `@property ${n} { syntax: '<length>'; inherits: true; initial-value: 0px; }`).join('\n'))

  // 1. static
  const staticLines = (band) => [
    ...all.map(([n, t]) => `${cssName(c, n)}: ${css(staticExpr(c, t, band))};`),
    `--fluid-gutter: ${css(staticExpr(c, gutter, band))};`,
  ]
  out.push(`/* 1. Static sizes, the drawn size in rem: what a browser without min() (before 2020) keeps. */`)
  out.push(block(':root', [
    `--fluid-build: "${buildId(c, tokens)}";`,
    `--fluid-k: ${+(1 / R).toFixed(6)}rem;`,
    `--fluid-page-max: ${pageMax};`,
    '--fluid-screen: 100vh;',
    ...staticLines('phone'),
  ]))
  for (const b of bands.slice(1)) out.push(media(b.from, block(':root', staticLines(b.name))))

  if (c.mode !== 'static') {
    // 2. fluid
    const fluidLines = (band, opts = {}) => [
      ...all.map(([n, t]) => `${cssName(c, n)}: ${css(tokenExpr(c, t, band, opts), zt(n, t))};`),
      `--fluid-gutter: ${css(tokenExpr(c, gutter, band, opts), z)};`,
      `--fluid-k: ${kCss(c, band, opts)};`,
      ...(band === 'desktop' ? [`--fluid-screen: ${css(screenExpr(c), z)};`] : []),
    ]
    // A wider band writes only what changes: in range mode most tokens are one clamp() for every width.
    // Safe in the cascade because this whole block follows the static one.
    const seen = new Map()
    const changed = (lines) => lines.filter((l) => {
      const [prop, value] = [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1)]
      if (seen.get(prop) === value) return false
      seen.set(prop, value)
      return true
    })
    const inner = [block(':root', changed(fluidLines('phone'))), ...bands.slice(1).flatMap((b) => {
      const lines = changed(fluidLines(b.name))
      return lines.length ? [media(b.from, block(':root', lines))] : []
    })]
    out.push(`/* 2. Fluid sizes (${c.mode} mode), where min()/max() and vw work. */`)
    out.push(`@supports (width: min(1px, 1vw)) {\n${inner.join('\n').replace(/^/gm, '  ')}\n}`)
  }

  // 3. the small viewport height for --fluid-screen
  out.push(`/* 3. One screen is the small viewport (it does not move with the iOS toolbar). */`)
  out.push(`@supports (height: 1svh) {\n${block(':root', ['--fluid-screen: 100svh;'], '  ')}\n}`)
  if (c.mode !== 'static') {
    out.push(`@supports (width: min(1px, 1vw)) and (height: 1svh) {\n${media(c.desktopFrom, block(':root', [`--fluid-screen: ${css(screenExpr(c), z)};`])).replace(/^/gm, '  ')}\n}`)
  }

  // 4. the height arm
  if (c.mode === 'frame' && c.fit) {
    const fitLines = [
      ...all.map(([n, t]) => `${cssName(c, n)}: ${css(tokenExpr(c, t, 'desktop', { fit: true }), zt(n, t))};`),
      `--fluid-gutter: ${css(tokenExpr(c, gutter, 'desktop', { fit: true }), z)};`,
      `--fluid-k: ${kCss(c, 'desktop', { fit: true })};`,
      `--fluid-screen: ${css(screenExpr(c, { fit: true }), z)};`,
    ]
    out.push(`/* 4. The height arm: a [data-fluid-fit] section (a hero, a pinned scene's stage) fits the window's
   height too, so it stays one screen on a short window. Desktop band only. */`)
    out.push(`@supports (width: min(1px, 1vw)) and (height: 1svh) {\n${media(c.desktopFrom, block('[data-fluid-fit]', fitLines)).replace(/^/gm, '  ')}\n}`)
  }

  // 5. the page
  out.push(`/* 5. The page container. Physical properties and a plain class: nothing here needs a newer browser. */`)
  out.push(block('.fluid-page', ['box-sizing: border-box;', 'width: 100%;', 'max-width: var(--fluid-page-max);', 'margin-left: auto;', 'margin-right: auto;', 'padding-left: var(--fluid-gutter);', 'padding-right: var(--fluid-gutter);']))
  return `${out.join('\n\n')}\n`
}
