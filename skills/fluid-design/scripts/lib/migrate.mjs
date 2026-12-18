// migrate.mjs — fluid-design 2 → 3. Version 2 sized everything as `n × unit` (--fluid,
// --fluid-display, --fluid-copy, --fluid-ui) with numbers set as CSS settings; version 3 has named
// tokens and one config. The conversion keeps the project's frame, bands, damping and limits, and
// maps the units:
//
//   var(--fluid), var(--fluid-ui), var(--fluid-chrome)   → var(--fluid-k)   (written by --write)
//   calc(N * var(--fluid-display | -copy | -<role>))     → a token (listed; name it with `fluid add`)

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cssDeclarations } from './css-scan.mjs'
import { CONFIG_VERSION, SCHEMA_URL } from './spec.mjs'

/** A config from fluid-design 1 or 2 (anything that is not version 3). */
export const isOld = (raw) => !!raw && typeof raw === 'object' && raw.version !== CONFIG_VERSION

/** The v2 numeric settings a project set on :root in its own CSS. */
export function readV2Settings(files, root) {
  const out = {}
  for (const rel of files) {
    let text
    try {
      text = readFileSync(join(root, rel), 'utf8')
    } catch {
      continue
    }
    for (const d of cssDeclarations(text, { file: rel })) {
      if (!d.name.startsWith('--fluid-') || !d.selectorList.some((s) => s.trim() === ':root') || d.atRules.length) continue
      const n = Number(d.value.trim())
      if (Number.isFinite(n)) out[d.name] = n
    }
  }
  return out
}

/** v2 config + settings → { config, notes }. */
export function migrateConfig(v2, settings = {}) {
  const s = (name, dflt) => settings[`--fluid-${name}`] ?? dflt
  const notes = []
  const bands = v2.bands ?? {}
  const on = (b) => b === undefined || b === true || (typeof b === 'object' && b.enabled !== false)
  const roles = {}
  for (const role of v2.roles ?? ['display', 'copy']) {
    roles[role] = { desktop: s(`desktop-${role}-damping`, role === 'display' ? 0.62 : role === 'copy' ? 0.33 : 0.5), phone: s(`phone-${role}-damping`, role === 'display' ? 0.85 : 0.6) }
  }
  const stack = v2.output?.stack ?? 'tailwind-v4'
  const styling = { 'tailwind-v4': 'tailwind', css: 'css', scss: 'scss', stylex: 'css' }[stack] ?? 'css'
  if (stack === 'stylex') notes.push('StyleX is not a styling of its own in 3: tokens are plain custom properties, which stylex.create reads as var(--text-body). The output is the css styling.')
  const framework = v2.output?.integration === 'next' ? 'next' : 'html'
  if (v2.output?.integration === 'vite') notes.push('The vite integration is gone: with zoom on, load zoom.classic.js first in <head> (references/stack-html.md).')
  if (on(bands.tablet)) notes.push(`v2's tablet band scaled the phone design up. In 3 the phone design runs up to desktopFrom, held between phoneScale.min and max. Add "tablet" only if the designer drew a tablet frame.`)
  if (on(bands.landscape)) notes.push('The landscape band is gone: a phone on its side is the phone band, held at phoneScale.max.')
  if (!on(bands.phone)) notes.push('v2 had the phone band off (flat 1px below desktop). In 3 use mode "static" for that, or keep the phone frame.')
  const grow = s('grow-until', null)
  if (grow === null) notes.push('v2 had no grow limit, so growUntil is "none" to keep sizes growing on wide screens. 3\'s default is "frame": sizes stop at the frame width.')
  if (v2.ui) notes.push('--fluid-ui (header, nav, footer) becomes --fluid-k: in 3 the root scale follows width only, which is what ui did. Inside [data-fluid-fit] k also fits the height.')
  notes.push('v2\'s base.css (box-sizing, overflow guard, focus ring) is not generated any more: keep your own reset. Do not put overflow hidden on html or body (references/fit.md).')
  const config = {
    $schema: SCHEMA_URL,
    version: CONFIG_VERSION,
    mode: 'frame',
    frame: { width: s('desktop-base-width', 1440), height: s('desktop-base-height', 900) },
    phone: { width: s('phone-base-width', 390) },
    desktopFrom: bands.desktop?.minWidth ?? 1024,
    growUntil: grow === null ? 'none' : Math.max(grow, s('desktop-base-width', 1440)),
    phoneScale: { min: s('phone-scale-min', 0.82), max: Math.max(s('phone-scale-max', 1.1), on(bands.tablet) ? s('tablet-scale-max', 1.3) : 1) },
    roles,
    fit: true,
    zoom: v2.zoom ?? true,
    page: { gutter: { desktop: s('desktop-container-padding', 80), phone: s('phone-container-padding', 24) } },
    tokens: {},
    output: { dir: v2.output?.dir ?? 'src/styles/fluid', styling, framework, prefix: styling === 'tailwind' ? 'fluid-' : '' },
  }
  if (config.frame.width < 1024) config.frame.width = 1024
  if (config.desktopFrom > config.frame.width) config.desktopFrom = config.frame.width
  return { config, notes }
}

const UNIT_K = /var\(\s*--fluid(-ui|-chrome)?\s*\)/g
const ROLE_USE = /calc\(\s*(-?\d*\.?\d+)\s*\*\s*var\(\s*--fluid-([a-z][\w-]*)\s*\)\s*\)/g

/** Rewrite the unit uses that map 1:1 (→ --fluid-k) and list the damped ones that need a token. */
export function rewriteUnits(text, roles) {
  const needs = []
  for (const m of text.matchAll(ROLE_USE)) if (roles.includes(m[2])) needs.push({ role: m[2], n: Number(m[1]) })
  const out = text.replace(UNIT_K, 'var(--fluid-k)')
  return { text: out, changed: out !== text, needs }
}
