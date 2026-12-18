// explain.mjs — fluid explain <W>x<H> [--zoom z] [--font px] [--fit] [--json]
// What every token is at a window, computed by the same expressions fluid.css holds.

import { resolve, isType, growWidth } from '../../lib/model.mjs'
import { gutterToken } from '../../lib/emit/css.mjs'
import { project } from '../files.mjs'
import { parseWxH, factor } from '../args.mjs'
import { c, fail, table } from '../ui.mjs'

const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1)

export function cmdExplain(flags, args) {
  if (!args[0]) fail('fluid explain <W>x<H>, e.g. fluid explain 1420x888', 2)
  const p = project(flags)
  const [w, h] = parseWxH(args[0])
  const zoom = factor(flags.zoom, 'zoom', 0.25, 5) ?? 1
  const font = factor(flags.font, 'font', 8, 48)
  const cfg = p.config
  const root = font ?? cfg.rootFontSize
  const tokens = { ...p.tokens, 'fluid-gutter': gutterToken(cfg) }
  const view = { w, h, zoom, root, fit: !!flags.fit }
  const r = resolve(cfg, tokens, view)
  const drawn = (t) => (r.band === 'desktop' ? t.desktop : r.band === 'tablet' ? (t.tablet ?? t.phone) : t.phone)
  if (flags.json) return void console.log(JSON.stringify({ window: [w, h], zoom, root, ...r }, null, 2))
  const G = growWidth(cfg)
  console.log(`${c.bold(`${w}×${h}`)}${zoom !== 1 ? ` at ${Math.round(zoom * 100)}% zoom (CSS ${fmt(r.cssWidth)}×${fmt(r.cssHeight)})` : ''}${font ? `, reader font ${font}px` : ''}${flags.fit ? ', inside [data-fluid-fit]' : ''}`)
  console.log(`band ${c.bold(r.band)} · ${cfg.mode} mode · one drawn px = ${r.k.toFixed(3)}px${r.band === 'desktop' && cfg.mode === 'frame' && r.cssWidth >= G ? ` · held (growUntil ${cfg.growUntil})` : ''}\n`)
  const rows = [['token', 'role', 'drawn', 'px', '% of drawn']]
  for (const [name, t] of Object.entries(tokens)) {
    const v = r.values[name]
    const d = drawn(t)
    rows.push([name, t.role + (cfg.zoom && isType(name, t) ? ' (zoom)' : ''), d, fmt(v), d ? `${Math.round((v / d) * 100)}%` : '—'])
  }
  console.log(table(rows))
  if (r.band === 'desktop' && cfg.mode === 'frame' && !flags.fit) {
    const one = (cfg.frame.height * r.k)
    if (one > r.cssHeight + 1) console.log(c.dim(`\nThe frame's height scales to ${fmt(one)}px here, ${fmt(one - r.cssHeight)}px more than the window: a one-screen section needs data-fluid-fit (fluid explain ${args[0]} --fit).`))
  }
}
