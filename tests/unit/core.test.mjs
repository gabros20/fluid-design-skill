// core.test.mjs — config validation, the maths, the emitters, DTCG, the audit rules, migration.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normaliseConfig, ConfigError, jsonSchema, STARTER_TOKENS } from '../../skills/fluid-design/scripts/lib/spec.mjs'
import { resolve, css, tokenExpr, isType } from '../../skills/fluid-design/scripts/lib/model.mjs'
import { buildOutput, zoomInline } from '../../skills/fluid-design/scripts/lib/emit/output.mjs'
import { readDtcg, writeDtcgToken, canonicaliseDtcg, patchDtcgText } from '../../skills/fluid-design/scripts/lib/project.mjs'
import { auditText } from '../../skills/fluid-design/scripts/lib/audit.mjs'
import { migrateConfig, rewriteUnits, isOld } from '../../skills/fluid-design/scripts/lib/migrate.mjs'
import { TOKENS } from '../helpers.mjs'

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`)
const cfg = (extra = {}) => normaliseConfig({ version: 3, tokens: TOKENS, ...extra })

test('validation lists every problem, with did-you-mean', () => {
  try {
    normaliseConfig({ version: 3, fram: {}, mode: 'frmae', tokens: { 'text-x': { role: 'dispaly', desktop: '96px' }, 'fluid-k': { desktop: 1 } } })
    assert.fail('should throw')
  } catch (err) {
    assert.ok(err instanceof ConfigError)
    const all = err.problems.join('\n')
    assert.match(all, /fram: unknown key — did you mean "frame"/)
    assert.match(all, /"frmae" is not one of .* did you mean "frame"/)
    assert.match(all, /desktop: expected a size in px as drawn/)
    assert.match(all, /"dispaly" is not a role .* did you mean "display"/)
    assert.match(all, /fluid- are fluid-design's own/)
  }
})

test('version 2 is refused with the migrate pointer; cross-field rules hold', () => {
  assert.throws(() => normaliseConfig({ version: 2 }), /fluid migrate/)
  assert.throws(() => normaliseConfig({ version: 3, growUntil: 1400 }), /growUntil \(1400\) must be at least frame.width/)
  assert.throws(() => normaliseConfig({ version: 3, tablet: { width: 834, from: 1100 } }), /tablet.from/)
  assert.throws(() => normaliseConfig({ version: 3, desktopFrom: 1800 }), /desktopFrom/)
  assert.throws(() => normaliseConfig({ version: 3, output: { prefix: 'fluid-' }, tokens: { gutter: { desktop: 1 } } }), /--fluid-gutter/)
  assert.ok(isOld({ version: 2 }) && !isOld({ version: 3 }))
})

test('the schema covers every key', () => {
  const s = jsonSchema()
  for (const k of ['mode', 'frame', 'phone', 'tablet', 'desktopFrom', 'rootFontSize', 'growUntil', 'phoneScale', 'roles', 'fit', 'zoom', 'page', 'tokens', 'source', 'output']) assert.ok(s.properties[k], k)
})

test('frame mode: exact at the frame, proportional below it, held above it', () => {
  const c = cfg()
  const at = resolve(c, c.tokens, { w: 1680, h: 1050 }).values
  for (const [n, t] of Object.entries(TOKENS)) near(at[n], t.desktop)
  const r = resolve(c, c.tokens, { w: 1420, h: 888 }).values
  near(r['space-section'], 160 * 1420 / 1680) // layout: proportional
  near(r['text-display'], 0.38 * 96 * 16 / 16 + 0.62 * 96 * 1420 / 1680) // display: damped
  assert.ok(r['text-body'] / 18 > r['space-section'] / 160, 'copy shrinks less than layout')
  const wide = resolve(c, c.tokens, { w: 2560, h: 1440 }).values
  for (const [n, t] of Object.entries(TOKENS)) near(wide[n], t.desktop)
})

test('growUntil as a screen width keeps scaling to it, then holds', () => {
  const c = cfg({ growUntil: 1920 })
  near(resolve(c, c.tokens, { w: 1920, h: 1200 }).values['space-section'], 160 * 1920 / 1680)
  near(resolve(c, c.tokens, { w: 2560, h: 1440 }).values['space-section'], 160 * 1920 / 1680)
  const none = cfg({ growUntil: 'none' })
  near(resolve(none, none.tokens, { w: 2520, h: 1440 }).values['space-section'], 240)
})

test('the height arm fits a short window; outside it nothing reads the height', () => {
  const c = cfg()
  const plain = resolve(c, c.tokens, { w: 1440, h: 760 }).values
  const plainTaller = resolve(c, c.tokens, { w: 1440, h: 1200 }).values
  assert.deepEqual(plain, plainTaller)
  const fit = resolve(c, c.tokens, { w: 1440, h: 760, fit: true })
  near(fit.values['space-section'], 160 * 760 / 1050)
  near(fit.k * 1050, 760)
})

test('phone band: exact at the phone frame, held between the scale limits', () => {
  const c = cfg()
  const at = resolve(c, c.tokens, { w: 390, h: 844 }).values
  for (const [n, t] of Object.entries(TOKENS)) near(at[n], t.phone)
  const small = resolve(c, c.tokens, { w: 280, h: 600 }).values
  near(small['space-section'], 72 * 0.82)
  const big = resolve(c, c.tokens, { w: 1000, h: 800 }).values
  near(big['space-section'], 72 * 1.3)
})

test('range and static modes', () => {
  const r = cfg({ mode: 'range' })
  near(resolve(r, r.tokens, { w: 390, h: 844 }).values['text-display'], 44)
  near(resolve(r, r.tokens, { w: 1680, h: 1050 }).values['text-display'], 96)
  near(resolve(r, r.tokens, { w: 1035, h: 900 }).values['text-display'], 70)
  near(resolve(r, r.tokens, { w: 2560, h: 1440 }).values['text-display'], 96)
  const s = cfg({ mode: 'static' })
  near(resolve(s, s.tokens, { w: 1100, h: 900 }).values['text-display'], 96)
  near(resolve(s, s.tokens, { w: 1000, h: 900 }).values['text-display'], 44)
  assert.doesNotMatch(buildOutput(s, s.tokens)['fluid.css'], /\d+vw/)
  // range: one clamp() serves every width, so the fluid block writes each token once
  const fluid = buildOutput(r, r.tokens)['fluid.css'].split('/* 2.')[1].split('/* 3.')[0]
  assert.equal(fluid.match(/--text-display:/g).length, 1)
  assert.match(fluid, /@media \(min-width: \d+px\) \{\s*:root \{[^}]*--fluid-k:/)
})

test('a reader font size moves the rem part only', () => {
  const c = cfg()
  const a = resolve(c, c.tokens, { w: 1680, h: 1050 }).values['text-body']
  const b = resolve(c, c.tokens, { w: 1680, h: 1050, root: 20 }).values['text-body']
  near(b / a, 1 + 0.67 * 0.25, 0.001)
})

test('zoom compensation multiplies the vw terms of type tokens only', () => {
  const c = cfg({ zoom: true })
  const out = buildOutput(c, c.tokens)
  assert.match(out['fluid.css'], /--text-display: min\(max\(calc\(5\.7143vw \* var\(--fluid-zoom, 1\)\)|var\(--fluid-zoom, 1\)/)
  const lines = out['fluid.css'].split('\n').filter((l) => /--space-section:/.test(l))
  for (const l of lines) assert.doesNotMatch(l, /fluid-zoom/)
  const z = resolve(c, c.tokens, { w: 1920, h: 1200, zoom: 1.25 }).values
  near(z['text-display'], 96 * 1.0 + 0, 0.01) // held at the frame size, so the zoom is the browser's own
  const zSmall = resolve(c, c.tokens, { w: 1440, h: 900, zoom: 1.25 }).values
  const noZ = resolve({ ...c, zoom: false }, c.tokens, { w: 1440, h: 900, zoom: 1.25 }).values
  assert.ok(zSmall['text-body'] > noZ['text-body'])
  near(zSmall['space-section'], noZ['space-section'])
  assert.ok(isType('text-x', { role: 'space' }) && !isType('space-x', { role: 'space' }))
})

test('fluid.css layers: static first, fluid and svh behind @supports, no motion properties', () => {
  const c = cfg()
  const f = buildOutput(c, c.tokens)['fluid.css']
  const iStatic = f.indexOf('--text-display: 2.75rem')
  const iSupports = f.indexOf('@supports (width: min(1px, 1vw))')
  assert.ok(iStatic > 0 && iSupports > iStatic)
  assert.match(f, /@property --text-display \{ syntax: '<length>'; inherits: true; initial-value: 0px; \}/)
  assert.match(f, /\[data-fluid-fit\]/)
  assert.doesNotMatch(f, /^\s*(transform|translate|scale|opacity|will-change|overflow)\s*:/m)
  assert.deepEqual(auditText(f, 'fluid.css').filter((x) => x.level === 'error'), [])
})

test('every styling and framework emits its files', () => {
  const files = (o, zoom = false) => Object.keys(buildOutput(normaliseConfig({ version: 3, tokens: TOKENS, zoom, output: o }), TOKENS)).sort()
  assert.deepEqual(files({ styling: 'css' }), ['README.md', 'fluid.css', 'fluid.d.ts', 'fluid.js'])
  assert.ok(files({ styling: 'scss' }).includes('_index.scss'))
  assert.ok(files({ styling: 'tailwind', prefix: 'fluid-' }).includes('tailwind.css'))
  assert.ok(files({ framework: 'html' }, true).includes('zoom.classic.js'))
  assert.ok(files({ framework: 'astro' }, true).includes('FluidHead.astro'))
  assert.ok(files({ framework: 'next' }, true).includes('FluidHead.tsx'))
  const tw = buildOutput(normaliseConfig({ version: 3, tokens: TOKENS, output: { styling: 'tailwind', prefix: 'fluid-' } }), TOKENS)['tailwind.css']
  assert.match(tw, /--text-display: var\(--fluid-text-display\)/)
  assert.match(tw, /--spacing-section: var\(--fluid-space-section\)/)
  assert.match(tw, /@custom-variant fluid-desktop \(@media \(min-width: 1024px\)\)/)
})

test('the zoom inline script hashes to its CSP hash', async () => {
  const { createHash } = await import('node:crypto')
  const { inline, sha256 } = zoomInline()
  assert.equal(sha256, `sha256-${createHash('sha256').update(inline).digest('base64')}`)
  assert.doesNotMatch(inline, /^\s*\/\//m)
})

test('DTCG: $extensions.fluid tokens, inherited $type, px and rem, object values', () => {
  const doc = {
    text: { $type: 'dimension', hero: { $value: '120px', $extensions: { fluid: { phone: '3rem', role: 'display' } } }, body: { $value: { value: 18, unit: 'px' }, $extensions: { fluid: { phone: 16 } } } },
    space: { section: { $type: 'dimension', $value: '10rem', $extensions: { fluid: { phone: '72px' } } }, plain: { $type: 'dimension', $value: '4px' } },
  }
  const t = readDtcg(doc, 16)
  assert.deepEqual(t['text-hero'], { role: 'display', desktop: 120, phone: 48 })
  assert.deepEqual(t['text-body'], { role: 'copy', desktop: 18, phone: 16 })
  assert.deepEqual(t['space-section'], { role: 'space', desktop: 160, phone: 72 })
  assert.equal(t['space-plain'], undefined)
})

test('audit rules fire on what they describe and stay quiet otherwise', () => {
  const rules = (css) => auditText(css, 'a.css').map((f) => f.rule)
  assert.deepEqual(rules(':root { --h: 100svh; }'), ['unguarded-unit'])
  assert.deepEqual(rules('@supports (height: 1svh) { :root { --h: 100svh; } }'), [])
  assert.deepEqual(rules('@supports (animation-timeline: view()) { .a { --w: calc(100cqi - 2rem); --h: 100lvh; } }'), [])
  assert.deepEqual(rules('@supports (display: grid) { .a { --h: 100lvh; } }'), ['unguarded-unit'])
  assert.deepEqual(rules(':root { --s: clamp(1rem, 2vw, 2rem); }'), ['unguarded-function'])
  assert.deepEqual(rules('.a { min-height: 100svh; }'), ['no-fallback'])
  assert.deepEqual(rules('.a { min-height: 100vh; min-height: 100svh; }'), [])
  assert.deepEqual(rules('.a { min-height: 100vh; }'), ['vh-without-svh'])
  assert.deepEqual(rules('.a { height: 100vh; height: 100dvh; }'), ['dvh-size'])
  assert.deepEqual(rules('.a { font-size: 18px; }'), ['raw-font-size'])
  assert.deepEqual(rules('.a { font-size: var(--text-body); }'), [])
  assert.deepEqual(rules('.a { margin: calc(12px * var(--fluid-k)); }'), ['length-times-length'])
  assert.deepEqual(rules('.a { margin: calc(12 * var(--fluid-k)); }'), [])
  // A unitless project property is a number: 100vw * 0.181 is valid
  assert.deepEqual(rules('.a { font-size: calc(100vw * var(--masthead)); }'), [])
  assert.deepEqual(rules('.a { margin: calc(var(--fluid-gutter) * 2px); }'), ['length-times-length'])
  assert.deepEqual(auditText('.a { margin: calc(2px * var(--space-4)); }', 'a.css', { lengths: new Set(['space-4']) }).map((f) => f.rule), ['length-times-length'])
  // var() defers validation like a custom property: an earlier declaration cannot rescue it
  assert.deepEqual(rules('.a { font-size: var(--step-2); font-size: min(10cqi, var(--step-3)); }'), ['unguarded-unit'])
  assert.deepEqual(rules('.a { padding: calc(2svh + var(--gap)); }'), ['unguarded-unit'])
  assert.deepEqual(rules('@supports (width: 1cqi) { .a { font-size: min(10cqi, var(--step-3)); } }'), [])
  assert.deepEqual(rules('@container (width >= 30rem) { .a { gap: max(2cqi, var(--gap)); } }'), [])
  assert.deepEqual(rules('@container (width >= 30rem) { .a { inline-size: 4cqi; } }'), [])
  assert.deepEqual(rules('@container (width >= 30rem) { .a { --h: calc(var(--x) + 10svh); } }'), ['unguarded-unit'])
  assert.deepEqual(rules('@supports not (height: 1lvh) { .a { --h: 100lvh; } }'), ['unguarded-unit'])
  assert.deepEqual(rules('.a { padding: calc(24 * var(--fluid)); }'), ['v2-unit'])
  assert.deepEqual(rules('.a { padding: var(--fluid-nope); }'), ['unknown-fluid-prop'])
  assert.deepEqual(rules('@supports (width: 1cqi) { :root { --w: 50cqi; } }'), ['container-units-root'])
  assert.deepEqual(rules('.a { padding-bottom: env(safe-area-inset-bottom); }'), ['env-no-fallback'])
  assert.deepEqual(rules('.a { padding-bottom: env(safe-area-inset-bottom, 0px); }'), [])
  assert.deepEqual(rules('img { object-position: calc(attr(data-x type(<number>), 50) * 1%) 50%; }'), ['typed-attr'])
  assert.deepEqual(rules('.bar { inline-size: attr(data-w px, 0px); }'), ['typed-attr'])
  assert.deepEqual(rules('.bar { inline-size: attr(data-w %); }'), ['typed-attr'])
  assert.deepEqual(rules('a::after { content: attr(href); }'), [])
  assert.deepEqual(rules('a::after { content: " (" attr(data-note) ")"; }'), [])
  assert.deepEqual(rules('main { overflow: hidden; }'), ['overflow-above-sticky'])
  assert.deepEqual(rules('body { overflow-x: hidden; }'), ['overflow-on-body'])
  assert.deepEqual(rules('html { overflow-x: clip; }'), [])
  const astro = '---\n---\n<div/>\n<style>\n.a { font-size: 18px; }\n</style>'
  assert.deepEqual(auditText(astro, 'x.astro').map((f) => [f.rule, f.line]), [['raw-font-size', 5]])
})

test('migration keeps the frame, damping and limits, and maps the units', () => {
  const { config, notes } = migrateConfig({ version: 2, bands: { tablet: { enabled: true }, landscape: true, desktop: { minWidth: 1100 } }, roles: ['display', 'copy'], ui: true, zoom: true, output: { stack: 'tailwind-v4', dir: 'src/fluid' } }, { '--fluid-desktop-base-width': 1680, '--fluid-desktop-base-height': 1050, '--fluid-desktop-display-damping': 0.7, '--fluid-grow-until': 1920 })
  assert.deepEqual(config.frame, { width: 1680, height: 1050 })
  assert.equal(config.desktopFrom, 1100)
  assert.equal(config.growUntil, 1920)
  assert.equal(config.roles.display.desktop, 0.7)
  assert.equal(config.output.styling, 'tailwind')
  assert.equal(config.output.prefix, 'fluid-')
  assert.ok(notes.some((n) => /landscape/.test(n)))
  normaliseConfig(config)
  const r = rewriteUnits('.a { padding: var(--fluid); margin: var( --fluid-ui ); font-size: calc(48 * var(--fluid-display)); }', ['display', 'copy'])
  assert.match(r.text, /padding: var\(--fluid-k\); margin: var\(--fluid-k\)/)
  assert.deepEqual(r.needs, [{ role: 'display', n: 48 }])
})

test('the starter tokens are valid and css() prints clamp()', () => {
  const c = normaliseConfig({ version: 3, tokens: STARTER_TOKENS })
  assert.match(css(tokenExpr(c, c.tokens['text-body'], 'phone')), /^clamp\(/)
})

test('DTCG: a min/max token is read as phone = min, desktop = max, and its shape is reported', () => {
  const info = { legacy: [], widths: [] }
  const doc = { step: { $type: 'dimension', 3: { $value: { value: 3, unit: 'rem' }, $extensions: { fluid: { min: { value: 3.25, unit: 'rem' }, max: { value: 8.25, unit: 'rem' }, maxVw: 1440 } } } } }
  assert.deepEqual(readDtcg(doc, 16, 't', info), { 'step-3': { role: 'copy', desktop: 132, phone: 52 } })
  assert.deepEqual(info.legacy, ['step-3'])
  assert.equal(info.widths[0].maxVw, 1440)
  assert.throws(() => readDtcg({ a: { $type: 'dimension', $value: '1rem', $extensions: { fluid: { phone: '1rem', min: '1rem', max: '2rem' } } } }, 16), /both phone and min\/max/)
  assert.throws(() => readDtcg({ a: { $type: 'dimension', $value: '1rem', $extensions: { fluid: { min: '1rem' } } } }, 16), /only one of min and max/)
})

// The starter's own file, abridged: hand-aligned, one-line and multi-line tokens, "-1" before "0".
const STARTER = `{
  "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
  "space": {
    "$type": "dimension",
    "4": { "$value": { "value": 1, "unit": "rem" } },
    "section": {
      "$value": { "value": 4, "unit": "rem" },
      "$extensions": { "fluid": { "min": { "value": 3, "unit": "rem" }, "max": { "value": 8, "unit": "rem" } } }
    }
  },
  "step": {
    "$type": "dimension",
    "-1": { "$value": { "value": 0.875, "unit": "rem" } },
    "3": { "$value": { "value": 3, "unit": "rem" }, "$extensions": { "fluid": { "min": { "value": 3.25, "unit": "rem" }, "max": { "value": 8.25, "unit": "rem" } } } }
  },
  "radius": { "$type": "dimension", "sm": { "$value": { "value": 2, "unit": "px" } } }
}
`

test('DTCG editing: only the edited tokens change, in the file\'s own layout and units', () => {
  const doc = JSON.parse(STARTER)
  const { names, edits } = canonicaliseDtcg(doc, 16, 'p')
  assert.deepEqual(names, ['space-section', 'step-3'])
  const out = patchDtcgText(STARTER, edits)
  const lines = out.split('\n')
  assert.equal(lines.length, STARTER.split('\n').length)
  // multi-line stays multi-line, one-line stays one-line, untouched lines are identical
  assert.equal(lines[6], '      "$value": { "value": 8, "unit": "rem" },')
  assert.equal(lines[7], '      "$extensions": { "fluid": { "phone": { "value": 3, "unit": "rem" } } }')
  assert.equal(lines[13], '    "3": { "$value": { "value": 8.25, "unit": "rem" }, "$extensions": { "fluid": { "phone": { "value": 3.25, "unit": "rem" } } } }')
  for (const i of [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 14, 15, 16]) assert.equal(lines[i], STARTER.split('\n')[i])
  assert.deepEqual(readDtcg(JSON.parse(out), 16), readDtcg(JSON.parse(STARTER), 16))

  // add: into the matching group, after its last entry, in rem like its siblings; role only when not the default
  const d2 = JSON.parse(out)
  const e1 = writeDtcgToken(d2, 'step-4', { role: 'display', desktop: 160, phone: 64 }, 16, 'copy')
  const e2 = writeDtcgToken(d2, 'space-hero', { role: 'space', desktop: 200, phone: 80 }, 16, 'space')
  const e3 = writeDtcgToken(d2, 'text-hero', { role: 'display', desktop: 120, phone: 48 }, 16, 'copy')
  const out2 = patchDtcgText(out, [e1, e2, e3])
  assert.match(out2, /\n {4}"4": \{ "\$value": \{ "value": 10, "unit": "rem" \}, "\$extensions": \{ "fluid": \{ "phone": \{ "value": 4, "unit": "rem" \}, "role": "display" \} \} \}\n {2}\}/)
  assert.match(out2, /\n {4}"hero": \{\n {6}"\$value": \{ "value": 12\.5, "unit": "rem" \},\n {6}"\$extensions": \{ "fluid": \{ "phone": \{ "value": 5, "unit": "rem" \} \} \}\n {4}\}/)
  assert.match(out2, /"text-hero": \{ "\$type": "dimension", "\$value": \{ "value": 7\.5, "unit": "rem" \}/)
  assert.ok(out2.indexOf('"-1"') < out2.indexOf('"3"'), 'key order kept')
  assert.deepEqual(Object.keys(readDtcg(JSON.parse(out2), 16)).sort(), ['space-hero', 'space-section', 'step-3', 'step-4', 'text-hero'])
})
