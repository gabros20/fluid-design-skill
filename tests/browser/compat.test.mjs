// compat.test.mjs — fluid-design 3 with the scroll-animation pack (3.1+) on one page: a pinned scene
// whose stage is a [data-fluid-fit] scope, a rail, a marquee, inside .fluid-page.
//
//   the stage pins (sticky holds at top 0 through the runway): fluid.css adds no overflow, no transform
//   the stage keeps the pack's height (100lvh); the fit tokens apply inside it, so its content fits
//   fluid.css writes none of the properties motion animates (opacity, translate, scale, transform)
//   the rail still travels its full width, and the marquee still moves
//
// The pack is read from SCROLL_SKILL, the sibling repository, or the installed skill.

import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve as resolvePath } from 'node:path'
import { homedir } from 'node:os'
import { project, serve, TOKENS, ENGINES, playwright, ROOT } from '../helpers.mjs'
import { resolve } from '../../skills/fluid-design/scripts/lib/model.mjs'

const PACK = [process.env.SCROLL_SKILL, resolvePath(ROOT, '../scroll-animation-skill/skills/scroll-animation'), join(homedir(), '.claude/skills/scroll-animation')].filter(Boolean).find((p) => existsSync(join(p, 'assets/elements/motion-pin.js')))

const { dir, config } = project({ tokens: { ...TOKENS, 'space-panel': { role: 'space', desktop: 640, phone: 300 } } })
const server = PACK ? await serve(dir, { '/motion/': join(PACK, 'assets') }) : null
after(() => server?.close())

writeFileSync(join(dir, 'index.html'), `<!doctype html><html lang="en" data-motion><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/fluid/fluid.css">
<link rel="stylesheet" href="/motion/core/motion.css">
<link rel="stylesheet" href="/motion/elements/motion-pin.css">
<link rel="stylesheet" href="/motion/elements/motion-marquee.css">
<script type="module" src="/motion/elements/motion-pin.js"></script>
<script type="module" src="/motion/elements/motion-marquee.js"></script>
<style>
  body { margin: 0; font-family: system-ui, sans-serif; }
  h1 { font-size: var(--text-display); margin: 0; line-height: 1.1; }
  p { font-size: var(--text-body); margin: 0; }
  .spacer { height: 120vh; }
  [data-act] { display: grid; align-content: center; gap: var(--space-gap); padding: var(--space-section) var(--fluid-gutter); box-sizing: border-box; }
  [data-rail-track] { padding-inline: var(--fluid-gutter); gap: var(--space-gap); }
  .panel { width: var(--space-panel); background: #ddd; }
  [data-marquee-row] > * { font-size: var(--text-display); padding-inline: var(--space-gap); }
</style></head><body>
<main class="fluid-page">
  <div class="spacer"></div>
  <motion-pin id="scene" style="--runway: 3">
    <div data-pin-stage data-fluid-fit>
      <section data-act><h1>One screen, drawn at the frame</h1><p>Copy under the headline.</p></section>
      <section data-act><h1>Second act</h1><p>More copy.</p></section>
    </div>
  </motion-pin>
  <div class="spacer"></div>
  <motion-pin id="rail" data-rail>
    <div data-pin-stage data-fluid-fit>
      <div data-rail-track><div class="panel">1</div><div class="panel">2</div><div class="panel">3</div><div class="panel">4</div></div>
    </div>
  </motion-pin>
  <div class="spacer"></div>
  <motion-marquee><div data-marquee-track><ul data-marquee-row><li>Fluid</li><li>Design</li><li>Scroll</li><li>Motion</li><li>Fluid</li><li>Design</li></ul></div></motion-marquee>
  <div class="spacer"></div>
</main></body></html>`)

const frames = (p, n = 3) => p.evaluate((n) => new Promise((r) => { const f = () => (--n ? requestAnimationFrame(f) : r()); requestAnimationFrame(f) }), n)

test('fluid.css writes nothing the motion layer owns', () => {
  const css = readFileSync(join(dir, 'fluid/fluid.css'), 'utf8')
  assert.doesNotMatch(css, /^\s*(opacity|translate|scale|rotate|transform|will-change|overflow|contain|content-visibility)\s*:/m)
})

for (const engine of ENGINES) {
  test(`${engine}: pins, fit stages, rail and marquee with fluid-design`, { skip: !PACK && 'scroll-animation pack not found (set SCROLL_SKILL)' }, async () => {
    const pw = await playwright()
    const b = await pw[engine].launch()
    try {
      const [w, h] = [1440, 760]
      const p = await b.newPage({ viewport: { width: w, height: h } })
      const errors = []
      p.on('pageerror', (e) => errors.push(String(e)))
      await p.goto(`${server.url}/`)
      await p.waitForFunction(() => customElements.get('motion-pin') && customElements.get('motion-marquee'))
      await frames(p)

      // the pinned scene: stage sticks at 0 mid-runway, is the pack's 100lvh, and its content fits it
      for (const at of [0.2, 0.5, 0.8]) {
        await p.evaluate((at) => {
          const el = document.getElementById('scene')
          const stage = el.querySelector('[data-pin-stage]')
          scrollTo(0, Math.round(el.getBoundingClientRect().top + scrollY + at * (el.offsetHeight - stage.offsetHeight)))
        }, at)
        await frames(p)
        const r = await p.evaluate(() => {
          const stage = document.querySelector('#scene [data-pin-stage]')
          const act = stage.querySelector('[data-act]:not([inert])') ?? stage.querySelector('[data-act]')
          const cs = getComputedStyle(stage)
          return { top: Math.round(stage.getBoundingClientRect().top), height: stage.offsetHeight, actHeight: act.scrollHeight, transform: cs.transform, h1: parseFloat(getComputedStyle(act.querySelector('h1')).fontSize), k: parseFloat(cs.getPropertyValue('--fluid-k')) }
        })
        assert.equal(r.top, 0, `${engine}: stage pinned at ${at}`)
        assert.equal(r.height, h, `${engine}: the stage keeps the pack's 100lvh`)
        assert.ok(r.actHeight <= r.height + 1, `${engine}: the act's content (${r.actHeight}px) fits the stage (${r.height}px)`)
        assert.equal(r.transform, 'none')
        const fit = resolve(config, config.tokens, { w, h, fit: true })
        assert.ok(Math.abs(r.h1 - fit.values['text-display']) < 0.6, `${engine}: h1 ${r.h1}px is the fit value ${fit.values['text-display']}`)
        assert.ok(Math.abs(r.k * 1050 - h) < 1, `${engine}: inside the stage one frame height is one screen`)
      }

      // the rail: travels until its last panel's right edge meets the stage's
      await p.evaluate(() => {
        const el = document.getElementById('rail')
        scrollTo(0, Math.round(el.getBoundingClientRect().top + scrollY + el.offsetHeight - innerHeight - 2))
      })
      await frames(p, 8)
      const rail = await p.evaluate(() => {
        const el = document.getElementById('rail')
        const stage = el.querySelector('[data-pin-stage]')
        const last = el.querySelector('[data-rail-track]').lastElementChild
        return { last: last.getBoundingClientRect().right, stage: stage.getBoundingClientRect().right, top: stage.getBoundingClientRect().top }
      })
      assert.ok(Math.abs(rail.last - rail.stage) <= 2 + (await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#rail [data-rail-track]')).paddingRight))), `${engine}: rail travelled to its last panel (${rail.last} vs ${rail.stage})`)

      // the marquee moves
      await p.evaluate(() => document.querySelector('motion-marquee').scrollIntoView({ block: 'center' }))
      const x0 = await p.evaluate(() => document.querySelector('[data-marquee-row] > *').getBoundingClientRect().left)
      await p.waitForTimeout(600)
      const x1 = await p.evaluate(() => document.querySelector('[data-marquee-row] > *').getBoundingClientRect().left)
      assert.notEqual(Math.round(x0), Math.round(x1), `${engine}: the marquee moves`)
      assert.deepEqual(errors, [])
    } finally {
      await b.close()
    }
  })
}
