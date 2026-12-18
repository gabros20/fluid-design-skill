// verify.mjs — fluid verify <url> [--engines chromium,firefox,webkit] [--checks …] [--json]
// Loads the page in real browsers and compares what they compute with the model:
//
//   build      the served --fluid-build is this config's (the stylesheet is current)
//   fidelity   every token on :root at phone, desktop, below and above the frame, within 0.5px
//   fit        inside the first [data-fluid-fit] on a short window, the fit values
//   font       a reader default font size of 20px reaches the rem part (Chromium, Firefox)
//   fallback   with every @supports rule removed, the tokens fall to the static sizes, none to 0
//   perf       style + layout per resize step, width and height (Chromium)
//
// Needs Playwright in the project (npm i -D playwright; npx playwright install).

import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolve, bandAt, evaluate, staticExpr } from '../../lib/model.mjs'
import { buildId, cssName, gutterToken } from '../../lib/emit/css.mjs'
import { project } from '../files.mjs'
import { c, fail, IS_BINARY, needsNode, table } from '../ui.mjs'

const ALL = ['build', 'fidelity', 'fit', 'font', 'fallback', 'perf']

async function playwright() {
  const req = createRequire(join(process.cwd(), 'noop.js'))
  for (const name of [process.env.FLUID_PLAYWRIGHT, 'playwright', 'playwright-core', '@playwright/test'].filter(Boolean)) {
    try {
      const path = name.startsWith('/') ? name : req.resolve(name)
      const mod = await import(pathToFileURL(path).href)
      return mod.chromium ? mod : mod.default
    } catch {}
  }
  fail('fluid verify needs Playwright in this project: npm i -D playwright && npx playwright install chromium firefox webkit (or FLUID_PLAYWRIGHT=/path/to/playwright/index.mjs)', 2)
}

/** Read custom properties on the first element matching `sel`, as px (registered lengths are px;
 * an unregistered value is measured through margin-left on a probe). */
function readProps(page, props, sel = ':root') {
  return page.evaluate(([props, sel]) => {
    const el = document.querySelector(sel)
    if (!el) return null
    const out = {}
    for (const p of props) {
      const probe = document.createElement('span')
      probe.style.cssText = `position:absolute;visibility:hidden;margin-left:var(${p}, -99999px)`
      ;(el === document.documentElement ? document.body : el).appendChild(probe)
      const v = parseFloat(getComputedStyle(probe).marginLeft)
      probe.remove()
      out[p] = v
    }
    return out
  }, [props, sel])
}

export async function cmdVerify(flags, args) {
  if (IS_BINARY) needsNode('fluid verify')
  const url = args[0]
  if (!url) fail('fluid verify <url>, e.g. fluid verify http://localhost:4321/', 2)
  const p = project(flags)
  const cfg = p.config
  const engines = String(flags.engines ?? 'chromium,firefox,webkit').split(',').map((s) => s.trim())
  const checks = flags.checks ? String(flags.checks).split(',') : ALL
  for (const ch of checks) if (!ALL.includes(ch)) fail(`--checks: ${ch} is not one of ${ALL.join(', ')}`, 2)
  const pw = await playwright()
  const tokens = { ...p.tokens, gutter: gutterToken(cfg) }
  const propOf = (n) => (n === 'gutter' ? '--fluid-gutter' : cssName(cfg, n))
  const props = Object.keys(tokens).map(propOf)
  const results = []
  const record = (engine, check, ok, detail) => results.push({ engine, check, ok, detail })

  const F = cfg.frame
  const windows = [[360, 740], [cfg.phone.width, 844], ...(cfg.tablet ? [[cfg.tablet.width, 1112]] : []), [cfg.desktopFrom, 768], [Math.round(F.width * 0.845), Math.round(F.height * 0.845)], [F.width, F.height], [Math.round(F.width * 1.143), Math.round(F.height * 1.143)]]

  for (const engine of engines) {
    if (!pw[engine]) fail(`--engines: ${engine} is not a Playwright browser`, 2)
    let browser
    try {
      browser = await pw[engine].launch()
    } catch (err) {
      record(engine, 'launch', false, String(err.message).split('\n')[0])
      continue
    }
    const page = await browser.newPage({ viewport: { width: F.width, height: F.height } })
    await page.goto(url, { waitUntil: 'load' })

    if (checks.includes('build')) {
      const served = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--fluid-build').trim().replace(/^["']|["']$/g, ''))
      const want = buildId(cfg, p.tokens)
      record(engine, 'build', served === want, served ? (served === want ? want : `served ${served}, config ${want}: run fluid generate, rebuild, reload`) : 'no --fluid-build on :root: fluid.css is not loaded')
    }

    if (checks.includes('fidelity')) {
      let worst = { err: 0 }
      for (const [w, h] of windows) {
        await page.setViewportSize({ width: w, height: h })
        const got = await readProps(page, props)
        const want = resolve(cfg, tokens, { w, h, zoomRuntime: false }).values
        for (const [n] of Object.entries(tokens)) {
          const err = Math.abs(got[propOf(n)] - want[n])
          if (err > worst.err) worst = { err, n, w, h, got: got[propOf(n)], want: want[n] }
        }
      }
      record(engine, 'fidelity', worst.err <= 0.5, worst.err <= 0.5 ? `${windows.length} windows, max error ${worst.err.toFixed(2)}px` : `${worst.n} at ${worst.w}×${worst.h}: ${worst.got.toFixed(2)}px, model ${worst.want.toFixed(2)}px`)
    }

    if (checks.includes('fit')) {
      const has = await page.evaluate(() => !!document.querySelector('[data-fluid-fit]'))
      if (!has) record(engine, 'fit', true, 'no [data-fluid-fit] on the page: skipped')
      else if (cfg.mode !== 'frame' || !cfg.fit) record(engine, 'fit', true, `fit is off (${cfg.mode} mode${cfg.fit ? '' : ', fit: false'}): skipped`)
      else {
        const w = Math.max(cfg.desktopFrom, Math.round(F.width * 0.857))
        const h = Math.round(w * 0.53)
        await page.setViewportSize({ width: w, height: h })
        const got = await readProps(page, props, '[data-fluid-fit]')
        const want = resolve(cfg, tokens, { w, h, fit: true, zoomRuntime: false }).values
        const errs = Object.keys(tokens).map((n) => [n, Math.abs(got[propOf(n)] - want[n])]).sort((a, b) => b[1] - a[1])
        record(engine, 'fit', errs[0][1] <= 0.5, `${w}×${h}: max error ${errs[0][1].toFixed(2)}px${errs[0][1] > 0.5 ? ` (${errs[0][0]})` : ''}`)
      }
    }

    if (checks.includes('font') && engine !== 'webkit') {
      // A reader's default font size: a Chromium setting through CDP, a Firefox pref at launch.
      const own = engine === 'firefox' ? await pw.firefox.launch({ firefoxUserPrefs: { 'font.size.variable.x-western': 20 } }) : null
      const ctx = await (own ?? browser).newContext({ viewport: { width: F.width, height: F.height } })
      const fp = await ctx.newPage()
      if (engine === 'chromium') {
        const cdp = await ctx.newCDPSession(fp)
        await cdp.send('Page.enable')
        await cdp.send('Page.setFontSizes', { fontSizes: { standard: 20 } })
      }
      await fp.goto(url, { waitUntil: 'load' })
      const root = await fp.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
      const got = await readProps(fp, props)
      const want = resolve(cfg, tokens, { w: F.width, h: F.height, root: 20, zoomRuntime: false }).values
      const n = Object.keys(p.tokens).find((x) => p.tokens[x].role === 'copy') ?? Object.keys(p.tokens)[0]
      const pinned = Math.abs(root - 20) >= 0.5
      const ok = !pinned && (!n || Math.abs(got[propOf(n)] - want[n]) <= 0.5)
      record(engine, 'font', ok, pinned ? `the root font stays ${root}px with a 20px reader default: html { font-size } is set in px; use a percentage or leave it` : n ? `${n} ${got[propOf(n)].toFixed(1)}px at a 20px default (model ${want[n].toFixed(1)})` : 'the root follows the reader')
      await ctx.close()
      if (own) await own.close()
    }

    if (checks.includes('fallback')) {
      await page.setViewportSize({ width: F.width, height: F.height })
      const stripped = await page.evaluate(() => {
        let n = 0
        const walk = (list) => {
          for (let i = list.length - 1; i >= 0; i--) {
            const r = list[i]
            if (r.constructor.name === 'CSSSupportsRule' || r.type === 12) {
              list === r.parentStyleSheet?.cssRules ? r.parentStyleSheet.deleteRule(i) : r.parentRule.deleteRule(i)
              n++
            } else if (r.cssRules) walk(r.cssRules)
          }
        }
        for (const s of document.styleSheets) {
          try {
            walk(s.cssRules)
          } catch {}
        }
        return n
      })
      const got = await readProps(page, props)
      const band = bandAt(cfg, F.width).name
      const bad = Object.entries(tokens).filter(([n, t]) => Math.abs(got[propOf(n)] - evaluate(staticExpr(cfg, t, band), { w: F.width, h: F.height, root: cfg.rootFontSize })) > 0.5 || !(got[propOf(n)] > 0 || (t[band] ?? t.desktop) === 0))
      record(engine, 'fallback', bad.length === 0, bad.length ? `${bad.map(([n]) => n).join(', ')} not at the static size with @supports removed` : `${stripped} @supports rules removed: every token at its static size`)
      await page.reload({ waitUntil: 'load' })
    }

    if (checks.includes('perf') && engine === 'chromium') {
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Performance.enable')
      const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
      const sweep = async (sizes) => {
        const a = await metric()
        for (const [w, h] of sizes) {
          await page.setViewportSize({ width: w, height: h })
          await page.evaluate(() => document.body.getBoundingClientRect().height)
        }
        const b = await metric()
        return ((b.RecalcStyleDuration - a.RecalcStyleDuration + b.LayoutDuration - a.LayoutDuration) * 1000) / sizes.length
      }
      const widths = Array.from({ length: 15 }, (_, i) => [1024 + i * 64, 900])
      const heights = Array.from({ length: 15 }, (_, i) => [1440, 700 + i * 32])
      const w = await sweep(widths)
      const h = await sweep(heights)
      record(engine, 'perf', true, `style + layout per resize step: width ${w.toFixed(1)}ms, height ${h.toFixed(1)}ms (compare against your own baseline; references/performance.md)`)
    }
    await browser.close()
  }

  if (flags.json) return void console.log(JSON.stringify(results, null, 2))
  console.log(table([['engine', 'check', '', 'detail'], ...results.map((r) => [r.engine, r.check, r.ok ? c.green('ok') : c.red('FAIL'), r.detail])]))
  if (results.some((r) => !r.ok)) process.exitCode = 1
}
