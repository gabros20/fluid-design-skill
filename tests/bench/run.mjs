#!/usr/bin/env node
// run.mjs — the sizing bench: main-thread cost of fluid-design 3's output, per mode, in Chromium,
// WebKit and Firefox. Each variant is one generated page (40 sections, 280 cards) in an iframe (its
// viewport); every test forces style and layout synchronously and times whole loops, in a
// cross-origin isolated page so timers are fine-grained.
//
//   first   style + layout of the whole page (display none → shown), 15 times
//   width   desktop resize 1024 → 1920 at 900 tall, 21 steps
//   height  desktop resize 700 → 1200 at 1440 wide, 21 steps
//   phone   resize 360 → 1016, 21 steps
//   anim    sampling 240 font-size animations whose keyframes read the tokens, 60 steps
//
// Variants: static, range, frame (the default), frame without @property, frame with the whole page
// in [data-fluid-fit], and cqi-page (tokens in container units on a page-wide container: the
// pattern references/performance.md warns against).
//
//   npm run bench [-- trials]        writes tests/bench/out/results.json and prints medians

import { createServer } from 'node:http'
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { dirname, join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { normaliseConfig } from '../../skills/fluid-design/scripts/lib/spec.mjs'
import { buildOutput } from '../../skills/fluid-design/scripts/lib/emit/output.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, 'out')
mkdirSync(out, { recursive: true })
const TRIALS = Number(process.argv[2] ?? 5)
const pw = (await import('playwright')).default

const TOKENS = {
  'text-h1': { role: 'display', desktop: 96, phone: 44 },
  'text-h2': { role: 'display', desktop: 64, phone: 34 },
  'text-h3': { role: 'copy', desktop: 28, phone: 22 },
  'text-body': { role: 'copy', desktop: 18, phone: 16 },
  'space-section': { desktop: 160, phone: 72 },
  'space-gap': { desktop: 32, phone: 16 },
  'space-card': { desktop: 32, phone: 20 },
}
const fluidCss = (extra) => {
  const c = normaliseConfig({ version: 3, tokens: TOKENS, ...extra })
  return buildOutput(c, c.tokens)['fluid.css']
}
// Every section and card a container, the tokens in cqi on what they hold: "components adapt to
// their container", page-wide.
const cqi = `section, .card { container-type: inline-size; }
${fluidCss({}).split('/* 2.')[0]}
@supports (width: 1cqi) { section > *, .card > * { ${Object.entries(TOKENS).map(([n, t]) => `--${n}: max(${(t.desktop / 16) * 0.6}rem, ${((t.desktop / 1680) * 100).toFixed(4)}cqi);`).join(' ')} } }`
const VARIANTS = {
  static: fluidCss({ mode: 'static' }),
  range: fluidCss({ mode: 'range' }),
  frame: fluidCss({}),
  'frame-unregistered': fluidCss({}).replace(/^@property .*$/gm, ''),
  'frame-fit': fluidCss({}),
  'cqi-page': cqi,
}
const consumer = `body{margin:0;font-family:system-ui,sans-serif}
.h1{font-size:var(--text-h1)}.h2{font-size:var(--text-h2)}.h3{font-size:var(--text-h3)}p{font-size:var(--text-body)}
section{padding-block:var(--space-section)}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr));gap:var(--space-gap)}
.card{padding:var(--space-card);border:1px solid #ccc}
@keyframes grow{from{font-size:var(--text-body)}to{font-size:var(--text-h2)}}
.anim .card .h3{animation:grow 4s linear paused}`
const body = Array.from({ length: 40 }, (_, i) => `<section class="fluid-page"><h2 class="h${i % 3 ? 2 : 1}">Section ${i}</h2><p>Copy for section ${i}, long enough to wrap across a line or two at most window widths.</p><div class="grid">${Array.from({ length: 7 }, (_, j) => `<div class="card"><h3 class="h3">Card ${j}</h3><p>Card copy ${j}.</p></div>`).join('')}</div></section>`).join('\n')
for (const [name, css] of Object.entries(VARIANTS)) {
  const wrap = name === 'frame-fit' ? ['<div data-fluid-fit>', '</div>'] : ['', '']
  writeFileSync(join(out, `${name}.html`), `<!doctype html><meta charset="utf-8"><style>${css}\n${consumer}</style><body>${wrap[0]}${body}${wrap[1]}</body>`)
}
writeFileSync(join(out, 'runner.html'), '<!doctype html><meta charset="utf-8"><body style="margin:0"><iframe id="f" style="border:0;display:block"></iframe>')

const server = createServer((req, res) => {
  const file = join(out, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (!file.startsWith(out) || !existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': extname(file) === '.html' ? 'text/html; charset=utf-8' : 'application/json', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin' })
  res.end(readFileSync(file))
}).listen(0, '127.0.0.1')
await new Promise((ok) => server.once('listening', ok))
const origin = `http://127.0.0.1:${server.address().port}`
const steps = (a, b, n = 21) => Array.from({ length: n }, (_, i) => Math.round(a + ((b - a) * i) / (n - 1)))

async function load(variant) {
  const f = document.getElementById('f')
  f.style.width = '1440px'
  f.style.height = '900px'
  await new Promise((ok) => { f.onload = ok; f.src = `${variant}.html?${Math.random()}` })
  await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
  return crossOriginIsolated
}
function run({ test, widths, heights }) {
  const f = document.getElementById('f')
  const doc = f.contentDocument
  const win = f.contentWindow
  const flush = () => doc.querySelector('section:last-child .card:last-child').getBoundingClientRect().top + doc.documentElement.offsetHeight
  const now = () => performance.now()
  if (test === 'first') {
    let total = 0
    for (let i = 0; i < 15; i++) {
      doc.documentElement.style.display = 'none'
      flush()
      const t = now()
      doc.documentElement.style.display = ''
      flush()
      total += now() - t
    }
    return { ms: total / 15 }
  }
  if (test === 'anim') {
    doc.documentElement.classList.add('anim')
    flush()
    const anims = doc.getAnimations()
    let total = 0
    for (let i = 1; i <= 60; i++) {
      for (const a of anims) a.currentTime = (i / 60) * 3999
      const t = now()
      flush()
      total += now() - t
    }
    doc.documentElement.classList.remove('anim')
    flush()
    return { ms: total / 60 }
  }
  let total = 0
  let ok = true
  for (let i = 0; i < widths.length; i++) {
    const t = now()
    f.style.width = `${widths[i]}px`
    f.style.height = `${heights[i]}px`
    void f.offsetWidth
    flush()
    total += now() - t
    ok &&= win.innerWidth === widths[i] && win.innerHeight === heights[i]
  }
  f.style.width = '1440px'
  f.style.height = '900px'
  flush()
  return { ms: total / widths.length, ok }
}
const TESTS = { first: {}, width: { widths: steps(1024, 1920), heights: steps(900, 900) }, height: { widths: steps(1440, 1440), heights: steps(700, 1200) }, phone: { widths: steps(360, 1016), heights: steps(800, 800) }, anim: {} }
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }

const results = {}
for (const type of [pw.chromium, pw.webkit, pw.firefox]) {
  const browser = await type.launch()
  const engine = `${type.name()} ${browser.version()}`
  const page = await browser.newPage({ viewport: { width: 2000, height: 1300 } })
  await page.goto(`${origin}/runner.html`)
  const acc = {}
  for (let trial = 0; trial <= TRIALS; trial++) {
    for (const v of Object.keys(VARIANTS).sort(() => Math.random() - 0.5)) {
      if (!(await page.evaluate(load, v))) throw new Error(`${engine}: not cross-origin isolated`)
      for (const [test, args] of Object.entries(TESTS)) {
        const r = await page.evaluate(run, { test, ...args })
        if (r.ok === false) throw new Error(`${engine} ${v} ${test}: the iframe did not take the size`)
        if (trial) ((acc[v] ??= {})[test] ??= []).push(r.ms)
      }
    }
  }
  results[engine] = Object.fromEntries(Object.keys(VARIANTS).map((v) => [v, Object.fromEntries(Object.entries(acc[v]).map(([k, xs]) => [k, +median(xs).toFixed(2)]))]))
  console.log(`\n${engine}: median ms per step (${TRIALS} trials)`)
  console.table(results[engine])
  await browser.close()
}
writeFileSync(join(out, 'results.json'), JSON.stringify({ date: new Date().toISOString(), trials: TRIALS, results }, null, 2))
server.close()
