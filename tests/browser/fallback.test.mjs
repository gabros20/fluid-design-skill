// fallback.test.mjs — old browsers, simulated in today's engines by renaming what they lack, so
// the real parser takes the real fallback path:
//
//   no min()/max()/clamp() (before 2020)   @supports (width: zmin(…)) is false
//   no svh (Safari < 15.4, Chrome < 108)   @supports (height: 1zvh) is false
//   no @property (Firefox < 128, Safari < 16.4)   the @property rules removed
//
// In each, the page must keep its sizes (the static rem values, or the width-only ones), never
// fall to 16px text and zero padding. The control proves the trap the guards avoid: the same fake
// unit in an unguarded custom property collapses the size.

import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { project, serve, page, TOKENS, ENGINES, playwright } from '../helpers.mjs'
import { resolve, evaluate, staticExpr, bandAt } from '../../skills/fluid-design/scripts/lib/model.mjs'

const { dir, config } = project({ tokens: TOKENS })
const css = readFileSync(join(dir, 'fluid/fluid.css'), 'utf8')
const SIMS = {
  modern: css,
  'no-min': css.replaceAll('@supports (width: min(1px, 1vw))', '@supports (width: zmin(1px, 1vw))'),
  'no-svh': css.replaceAll('(height: 1svh)', '(height: 1zvh)'),
  'no-property': css.replace(/^@property .*$/gm, ''),
  'none of them': css.replaceAll('@supports (width: min(1px, 1vw))', '@supports (width: zmin(1px, 1vw))').replaceAll('(height: 1svh)', '(height: 1zvh)').replace(/^@property .*$/gm, ''),
}
for (const [name, text] of Object.entries(SIMS)) writeFileSync(join(dir, `fluid/${name.replace(/ /g, '-')}.css`), text)
writeFileSync(join(dir, 'control.html'), `<!doctype html><style>:root { --x: 10zvh; } h1 { font-size: 40px; font-size: var(--x); } p { font-size: 40px; font-size: 10zvh; }</style><h1>a</h1><p>b</p>`)
const server = await serve(dir)
after(() => server.close())

const read = (p) => p.evaluate(() => {
  const cs = (s) => getComputedStyle(document.querySelector(s))
  return { h1: parseFloat(cs('h1').fontSize), body: parseFloat(cs('p').fontSize), pad: parseFloat(cs('section:nth-of-type(2)').paddingTop), hero: document.querySelector('.hero').getBoundingClientRect().height, gutter: parseFloat(cs('main').paddingLeft) }
})

for (const engine of ENGINES) {
  test(`${engine}: every simulated old browser keeps the layout`, async () => {
    const pw = await playwright()
    const b = await pw[engine].launch()
    try {
      for (const [name] of Object.entries(SIMS)) {
        const file = `${name.replace(/ /g, '-')}.css`
        writeFileSync(join(dir, `${file}.html`), page({ css: `fluid/${file}` }))
        for (const [w, h] of [[390, 844], [1420, 760], [1680, 1050]]) {
          const p = await b.newPage({ viewport: { width: w, height: h } })
          await p.goto(`${server.url}/${file}.html`)
          const got = await read(p)
          const band = bandAt(config, w).name
          const st = (n) => evaluate(staticExpr(config, TOKENS[n], band), { w, h, root: 16 })
          const fl = resolve(config, TOKENS, { w, h }).values
          const fit = resolve(config, TOKENS, { w, h, fit: true }).values
          const noMin = name === 'no-min' || name === 'none of them'
          const noSvh = name === 'no-svh' || name === 'none of them'
          const desktop = band === 'desktop'
          // The h1 and the body copy sit in the [data-fluid-fit] hero; the second section does not.
          const inHero = (n) => (noMin ? st(n) : !noSvh && desktop ? fit[n] : fl[n])
          const outside = (n) => (noMin ? st(n) : fl[n])
          const where = `${name} at ${w}×${h}`
          assert.ok(Math.abs(got.h1 - inHero('text-display')) < 0.6, `${where}: h1 ${got.h1}, want ${inHero('text-display')}`)
          assert.ok(Math.abs(got.body - inHero('text-body')) < 0.6, `${where}: body ${got.body}, want ${inHero('text-body')}`)
          assert.ok(Math.abs(got.pad - outside('space-section')) < 0.6, `${where}: section padding ${got.pad}, want ${outside('space-section')}`)
          assert.ok(got.gutter > 10, `${where}: gutter ${got.gutter}`)
          assert.ok(got.h1 > 30 && got.pad > 50, `${where}: nothing collapsed`)
          // The hero is one screen when every feature is there; in an old browser it is at least one.
          if (name === 'modern' || name === 'no-property') assert.ok(Math.abs(got.hero - (desktop ? Math.min(h, (1050 * w) / 1680) : h)) < 2, `${where}: hero ${got.hero}, want one screen`)
          else assert.ok(got.hero >= h - 2 || got.hero >= (1050 * w) / 1680 - 2, `${where}: hero ${got.hero} shorter than a screen`)
          await p.close()
        }
      }
      const c = await b.newPage()
      await c.goto(`${server.url}/control.html`)
      const ctl = await c.evaluate(() => ({ h1: parseFloat(getComputedStyle(document.querySelector('h1')).fontSize), p: parseFloat(getComputedStyle(document.querySelector('p')).fontSize) }))
      assert.ok(ctl.h1 < 40 && ctl.h1 <= 32, `control: an unguarded custom property with an unknown unit collapses (h1 ${ctl.h1}px, the earlier 40px is lost)`)
      assert.equal(ctl.p, 40, 'control: on a normal property the earlier declaration wins')
    } finally {
      await b.close()
    }
  })
}

// Container queries in a component: without them (an unknown at-rule is dropped whole) the base
// layout written outside the query stays. This is the rule references/fallbacks.md gives for them.
test('container queries degrade to the base layout', async () => {
  const html = (at) => `<!doctype html><style>
    .wrap { container-type: inline-size; width: 800px; }
    .card { display: grid; grid-template-columns: 1fr; }
    ${at} (min-width: 600px) { .card { grid-template-columns: 1fr 1fr; } }
  </style><div class="wrap"><div class="card"><i>a</i><i>b</i></div></div>`
  writeFileSync(join(dir, 'cq.html'), html('@container'))
  writeFileSync(join(dir, 'cq-old.html'), html('@zcontainer'))
  const pw = await playwright()
  for (const engine of ENGINES) {
    const b = await pw[engine].launch()
    const p = await b.newPage()
    const cols = async (f) => {
      await p.goto(`${server.url}/${f}`)
      return p.evaluate(() => getComputedStyle(document.querySelector('.card')).gridTemplateColumns.split(' ').length)
    }
    assert.equal(await cols('cq.html'), 2, `${engine}: the query applies`)
    assert.equal(await cols('cq-old.html'), 1, `${engine}: without it, the base layout`)
    await b.close()
  }
})
