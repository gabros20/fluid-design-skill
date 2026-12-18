// verify.test.mjs — `fluid verify` against generated pages in Chromium, Firefox and WebKit: the
// browsers compute what the model says, in every mode, with a tablet frame and a grow limit, inside
// the height arm, with a reader font size, and with every @supports rule removed.

import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { project, serve, fluidAsync, page, TOKENS, ENGINES } from '../helpers.mjs'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const servers = []
after(() => Promise.all(servers.map((s) => s.close())))

const CASES = [
  ['frame', { tokens: TOKENS }],
  ['range', { mode: 'range', tokens: TOKENS }],
  ['static', { mode: 'static', tokens: TOKENS }],
  ['frame 1440 + tablet', { frame: { width: 1440, height: 900 }, phone: { width: 402 }, tablet: { width: 834, from: 640 }, tokens: { ...TOKENS, 'text-display': { role: 'display', desktop: 96, phone: 44, tablet: 64 } } }],
  ['grow 1920 + zoom', { growUntil: 1920, zoom: true, tokens: TOKENS }],
  ['tailwind prefix', { tokens: TOKENS, output: { styling: 'tailwind', prefix: 'fluid-' } }],
]

for (const [name, config] of CASES) {
  test(`verify: ${name}`, async () => {
    const { dir } = project(config)
    const prefix = config.output?.prefix ?? ''
    writeFileSync(join(dir, 'index.html'), page().replaceAll('var(--text-', `var(--${prefix}text-`).replaceAll('var(--space-', `var(--${prefix}space-`))
    const s = await serve(dir)
    servers.push(s)
    const r = await fluidAsync(['verify', `${s.url}/`, '--json', '--engines', ENGINES.join(',')], dir)
    assert.equal(r.code === 0 || r.code === 1, true, r.err)
    const rows = JSON.parse(r.out)
    const failed = rows.filter((x) => !x.ok)
    assert.deepEqual(failed, [], JSON.stringify(failed, null, 2))
    for (const e of ENGINES) for (const ch of ['build', 'fidelity', 'fit', 'fallback']) assert.ok(rows.some((x) => x.engine === e && x.check === ch), `${e} ${ch} ran`)
  })
}

test('verify catches a stale stylesheet and a pinned root font size', async () => {
  const { dir } = project({ tokens: TOKENS })
  writeFileSync(join(dir, 'index.html'), page({ head: '<style>html { font-size: 16px }</style>' }))
  const s = await serve(dir)
  servers.push(s)
  const cfg = JSON.parse((await import('node:fs')).readFileSync(join(dir, 'fluid.config.json'), 'utf8'))
  cfg.frame = { width: 1440, height: 900 }
  writeFileSync(join(dir, 'fluid.config.json'), JSON.stringify(cfg))
  const rows = JSON.parse((await fluidAsync(['verify', `${s.url}/`, '--json', '--engines', 'chromium', '--checks', 'build,font'], dir)).out)
  assert.equal(rows.find((x) => x.check === 'build').ok, false)
  assert.match(rows.find((x) => x.check === 'font').detail, /html \{ font-size \} is set in px/)
})
