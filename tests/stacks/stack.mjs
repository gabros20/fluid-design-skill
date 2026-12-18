// stack.mjs — what the stack tests share. Each stack is a real project wired as its reference says
// (references/stack-html.md, stack-astro.md, stack-next.md): generate, check, build, serve, then
// `fluid verify` in Chromium, Firefox and WebKit, and a look at the built CSS for the fallback layers.

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, serve, fluid, fluidAsync, ENGINES } from '../helpers.mjs'

/** Every CSS the built site ships: .css files and inline <style> blocks, whitespace-normalised. */
export function shippedCss(dir) {
  let css = ''
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name)
      if (statSync(p).isDirectory()) walk(p)
      else if (name.endsWith('.css')) css += readFileSync(p, 'utf8')
      else if (name.endsWith('.html')) for (const m of readFileSync(p, 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) css += m[1]
    }
  }
  walk(dir)
  return css.replace(/\s+/g, '').replaceAll("'", '"').toLowerCase()
}

/**
 * name    the folder under tests/stacks
 * build   the build command (argv) or null
 * served  the folder to serve, relative to the fixture
 * prefix  the token prefix in the config
 */
export function stack({ name, build = null, served = '.', prefix = '' }) {
  const dir = join(ROOT, 'tests/stacks', name)
  let server

  before(async () => {
    const g = fluid(['generate', '--force'], dir)
    assert.equal(g.code, 0, g.err || g.out)
    if (build) execFileSync(build[0], build.slice(1), { cwd: dir, stdio: 'inherit' })
    server = await serve(join(dir, served))
  })
  after(() => server?.close())

  test(`${name}: fluid check passes (config, generated files current, no audit errors)`, () => {
    const r = fluid(['check'], dir)
    assert.equal(r.code, 0, r.out + r.err)
  })

  test(`${name}: the built CSS keeps every fallback layer`, () => {
    const css = shippedCss(join(dir, served))
    for (const s of ['@supports(width:min(1px,1vw))', '@supports(height:1svh)', `@property--${prefix}text-display{syntax:"<length>"`, '[data-fluid-fit]', '--fluid-screen:100vh', '.fluid-page{']) {
      assert.ok(css.includes(s.toLowerCase()), `shipped CSS contains ${s}`)
    }
  })

  test(`${name}: fluid verify in ${ENGINES.join(', ')}`, async () => {
    const r = await fluidAsync(['verify', `${server.url}/`, '--json', '--engines', ENGINES.join(',')], dir)
    const rows = JSON.parse(r.out || '[]')
    assert.ok(rows.length, r.err)
    const failed = rows.filter((x) => !x.ok)
    assert.deepEqual(failed, [], JSON.stringify(failed, null, 2))
    for (const e of ENGINES) for (const ch of ['build', 'fidelity', 'fit', 'fallback']) assert.ok(rows.some((x) => x.engine === e && x.check === ch), `${e} ${ch} ran`)
  })

  test(`${name}: the zoom head script is the first blocking script, with no CSP violation`, async () => {
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    const page = await browser.newPage()
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => (window.__csp ??= []).push(e.violatedDirective)))
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`${server.url}/`)
    const state = await page.evaluate(() => ({
      zoom: getComputedStyle(document.documentElement).getPropertyValue('--fluid-zoom').trim(),
      // The first blocking script in <head> (React hoists its own async chunks above it; those do
      // not block the first paint, this one has to run before it).
      firstScript: ((s) => !!s && (s.textContent.includes('installFluidZoom') || /zoom\.classic\.js$/.test(s.src)))(document.head.querySelector('script:not([async]):not([defer]):not([type="module"]):not([nomodule])')),
      csp: window.__csp ?? [],
    }))
    await browser.close()
    assert.deepEqual(errors, [])
    assert.equal(state.zoom, '1', 'the runtime wrote --fluid-zoom')
    assert.ok(state.firstScript, 'the zoom script is the first blocking script in <head>')
    assert.deepEqual(state.csp, [], 'no CSP violation')
  })

  return { dir, url: () => server.url }
}
