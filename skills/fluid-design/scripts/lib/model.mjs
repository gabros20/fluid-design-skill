// model.mjs — the sizing maths, written once as expressions that both print as CSS and evaluate
// to px. The generated stylesheet and `fluid explain` / `fluid verify` read the same expression,
// so they cannot disagree.
//
//   lin({ rem, vw, svh })            a sum of terms (calc)
//   min(...), max(...), clamp(a,b,c)  comparisons
//   css(expr, { zoom })              → CSS text (vw terms × var(--fluid-zoom, 1) with zoom on)
//   evaluate(expr, env)              → px, env = { w, h, root, zoomVar }
//
//   bandsOf(config)                  [{ name, from, frame }]
//   tokenExpr(config, token, band, { fit })    the expression of one token in one band
//   kExpr / screenExpr               --fluid-k (one drawn px) and --fluid-screen (the frame's height)
//   resolve(config, tokens, view)    { band, values: { name: px } } at a window, the way a browser does

const r4 = (n) => +n.toFixed(4)

/** Type sizes (display, copy, or a name in a text-/type-/font- group) follow browser zoom when the
 * zoom runtime is on; layout sizes never do, so the page still fits the zoomed window. */
export const isType = (name, t) => t.role === 'display' || t.role === 'copy' || /^(text|type|font)-/.test(name)

export const lin = (terms) => ({ k: 'lin', rem: terms.rem ?? 0, vw: terms.vw ?? 0, svh: terms.svh ?? 0 })
export const min = (...args) => ({ k: 'min', args })
export const max = (...args) => ({ k: 'max', args })
export const clamp = (lo, val, hi) => max(lo, min(val, hi))

function linCss(e, zoom) {
  const parts = []
  if (e.rem) parts.push(`${r4(e.rem)}rem`)
  const zv = (v, unit) => (zoom ? `${r4(v)}${unit} * var(--fluid-zoom, 1)` : `${r4(v)}${unit}`)
  if (e.vw) parts.push(zv(e.vw, 'vw'))
  if (e.svh) parts.push(zv(e.svh, 'svh'))
  if (!parts.length) return '0px'
  if (parts.length === 1 && !zoom) return parts[0]
  return `calc(${parts.join(' + ').replace(/\+ -/g, '- ')})`
}

/** CSS text. `calc()` around a lone term is dropped; min()/max() take calc sums directly. */
export function css(e, { zoom = false } = {}) {
  if (e.k === 'lin') return linCss(e, zoom)
  // A clamp() is max(lo, min(val, hi)): print it as clamp() — shorter and the same everywhere.
  if (e.k === 'max' && e.args.length === 2 && e.args[1].k === 'min' && e.args[1].args.length === 2 && e.args[0].k === 'lin' && e.args[1].args[1].k === 'lin')
    return `clamp(${css(e.args[0], { zoom })}, ${strip(css(e.args[1].args[0], { zoom }))}, ${css(e.args[1].args[1], { zoom })})`
  return `${e.k}(${e.args.map((a) => strip(css(a, { zoom }))).join(', ')})`
}
// Inside min()/max()/clamp() a sum needs no calc() of its own.
const strip = (s) => (s.startsWith('calc(') ? s.slice(5, -1) : s)

export function evaluate(e, env) {
  const { w, h, root = 16, zoomVar = 1 } = env
  if (e.k === 'lin') return e.rem * root + (e.vw * w * zoomVar) / 100 + (e.svh * h * zoomVar) / 100
  const xs = e.args.map((a) => evaluate(a, env))
  return e.k === 'min' ? Math.min(...xs) : Math.max(...xs)
}

// ── bands ──────────────────────────────────────────────────────────────────

/** The bands in cascade order. `from` is the window width the band starts at. */
export function bandsOf(c) {
  const out = [{ name: 'phone', from: 0, frame: c.phone.width }]
  if (c.tablet) out.push({ name: 'tablet', from: c.tablet.from, frame: c.tablet.width })
  out.push({ name: 'desktop', from: c.desktopFrom, frame: c.frame.width })
  return out
}

export const bandAt = (c, w) => bandsOf(c).filter((b) => w >= b.from).at(-1)

/** The width sizes stop growing at, or Infinity. */
export const growWidth = (c) => (c.growUntil === 'frame' ? c.frame.width : c.growUntil === 'none' ? Infinity : c.growUntil)

const drawn = (t, band) => (band === 'desktop' ? t.desktop : band === 'tablet' ? (t.tablet ?? t.phone) : t.phone)
const damp = (c, t, band) => {
  const r = c.roles[t.role]
  return band === 'desktop' ? r.desktop : r.phone
}

/** The static size of a token in a band: the drawn size in rem. Every browser understands it. */
export function staticExpr(c, t, band) {
  return lin({ rem: drawn(t, band) / c.rootFontSize })
}

/** The fluid expression of a token in a band, in the config's mode. */
export function tokenExpr(c, t, band, { fit = false } = {}) {
  const R = c.rootFontSize
  if (c.mode === 'static') return staticExpr(c, t, band)
  if (c.mode === 'range') {
    const p = t.phone
    const d = t.desktop
    const [x1, x2] = [c.phone.width, c.frame.width]
    const slope = (d - p) / (x2 - x1)
    const intercept = p - slope * x1
    if (p === d) return lin({ rem: d / R })
    return clamp(lin({ rem: Math.min(p, d) / R }), lin({ rem: intercept / R, vw: slope * 100 }), lin({ rem: Math.max(p, d) / R }))
  }
  // frame
  const N = drawn(t, band)
  const d = damp(c, t, band)
  if (N === 0) return lin({})
  if (band === 'desktop') {
    const F = c.frame.width
    const H = c.frame.height
    // proportional part with factor f of N: N·f·100vw / F (and, in a fit scope, the smaller of that and the height term)
    const prop = (f, rem = 0) => (fit
      ? min(lin({ rem, vw: (N * f * 100) / F }), lin({ rem, svh: (N * f * 100) / H }))
      : lin({ rem, vw: (N * f * 100) / F }))
    const base = d >= 1 ? prop(1) : max(prop(1), prop(d, ((1 - d) * N) / R))
    const G = growWidth(c)
    return G === Infinity ? base : min(base, lin({ rem: (N * G) / F / R }))
  }
  const P = band === 'tablet' ? c.tablet.width : c.phone.width
  const val = d >= 1 ? lin({ vw: (N * 100) / P }) : lin({ rem: ((1 - d) * N) / R, vw: (d * N * 100) / P })
  return clamp(lin({ rem: (N * c.phoneScale.min) / R }), val, lin({ rem: (N * c.phoneScale.max) / R }))
}

/** --fluid-k: one drawn px at the current window (frame-proportional, capped like the tokens). */
export function kExpr(c, band, { fit = false } = {}) {
  return tokenExpr({ ...c, mode: 'frame', roles: { ...c.roles, space: { desktop: 1, phone: 1 } } }, { role: 'space', desktop: 1, phone: 1, tablet: 1 }, band, { fit })
}

/** --fluid-screen: the frame's height at the current scale (desktop band). In a fit scope it is
 * one screen whenever the height binds. */
export function screenExpr(c, { fit = false } = {}) {
  const t = { role: 'space', desktop: c.frame.height, phone: c.frame.height }
  return tokenExpr({ ...c, mode: 'frame' }, t, 'desktop', { fit })
}

/** Every token's px at a window, as the browser computes them.
 * view = { w, h, zoom = 1, root = config root, fit = false, zoomRuntime = config.zoom } */
export function resolve(c, tokens, view) {
  const zoom = view.zoom ?? 1
  const w = view.w / zoom
  const h = view.h / zoom
  const band = bandAt(c, w).name
  const env = { w, h, root: view.root ?? c.rootFontSize, zoomVar: (view.zoomRuntime ?? c.zoom) ? zoom : 1 }
  const fit = Boolean(view.fit) && c.mode === 'frame' && c.fit && band === 'desktop'
  const values = {}
  for (const [name, t] of Object.entries(tokens)) values[name] = evaluate(tokenExpr(c, t, band, { fit }), isType(name, t) ? env : { ...env, zoomVar: 1 })
  return { band, cssWidth: w, cssHeight: h, values, k: evaluate(kExpr(c, band, { fit }), { ...env, zoomVar: 1 }) }
}
