// helpers.mjs — what the test files share: a static server, scratch projects, the CLI, Playwright.

import { createServer } from 'node:http'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { normaliseConfig } from '../skills/fluid-design/scripts/lib/spec.mjs'
import { buildOutput } from '../skills/fluid-design/scripts/lib/emit/output.mjs'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const SKILL = join(ROOT, 'skills/fluid-design')
export const FLUID = join(SKILL, 'bin/fluid')
export const ENGINES = (process.env.ENGINES ?? 'chromium,firefox,webkit').split(',')

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' }

/** Serve `dir` on a free port. `routes` maps a URL path to a directory (for packs outside dir). */
export function serve(dir, routes = {}) {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const base = Object.keys(routes).find((r) => path.startsWith(r))
    let file = base ? join(routes[base], path.slice(base.length)) : join(dir, path)
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    if (!existsSync(file)) {
      res.writeHead(404).end('not found')
      return
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
    res.end(readFileSync(file))
  })
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((d) => server.close(d)) })))
}

/** A scratch folder. `inRepo` puts it under tests/.out (gitignored), where node_modules resolve. */
export function tmp(name = 'fluid', { inRepo = false } = {}) {
  const base = inRepo ? join(ROOT, 'tests/.out') : tmpdir()
  mkdirSync(base, { recursive: true })
  return mkdtempSync(join(base, `${name}-`))
}

/** A scratch project: fluid.config.json plus its generated folder at ./fluid, and any extra files. */
export function project(config, files = {}, { inRepo = false } = {}) {
  const dir = tmp('fluid', { inRepo })
  const raw = { version: 3, ...config, output: { dir: 'fluid', ...(config.output ?? {}) } }
  writeFileSync(join(dir, 'fluid.config.json'), JSON.stringify(raw, null, 2))
  const c = normaliseConfig(raw)
  for (const [rel, content] of Object.entries(buildOutput(c, c.tokens))) {
    mkdirSync(join(dir, 'fluid'), { recursive: true })
    writeFileSync(join(dir, 'fluid', rel), content)
  }
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    writeFileSync(join(dir, rel), content)
  }
  return { dir, config: c }
}

// Scratch projects have no node_modules: verify finds the repository's Playwright through this.
const PLAYWRIGHT = createRequire(join(ROOT, 'package.json')).resolve('playwright')

export function fluid(args, cwd, env = {}) {
  const r = spawnSync(process.execPath, [FLUID, ...args], { cwd, encoding: 'utf8', env: { FLUID_PLAYWRIGHT: PLAYWRIGHT, ...process.env, ...env, NO_COLOR: '1' } })
  return { code: r.status, out: r.stdout, err: r.stderr }
}

/** The CLI without blocking the event loop: for commands that load a page this process serves. */
export function fluidAsync(args, cwd, env = {}) {
  return new Promise((done) => {
    const p = spawn(process.execPath, [FLUID, ...args], { cwd, env: { FLUID_PLAYWRIGHT: PLAYWRIGHT, ...process.env, ...env, NO_COLOR: '1' } })
    let out = ''
    let err = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (err += d))
    p.on('close', (code) => done({ code, out, err }))
  })
}

export async function playwright() {
  return import('playwright')
}

export const TOKENS = {
  'text-display': { role: 'display', desktop: 96, phone: 44 },
  'text-body': { role: 'copy', desktop: 18, phone: 16 },
  'space-section': { role: 'space', desktop: 160, phone: 72 },
  'space-gap': { role: 'space', desktop: 32, phone: 16 },
}

/** A page that uses every token, with a fit hero. */
export function page({ css = 'fluid/fluid.css', head = '', body = '' } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${head}<link rel="stylesheet" href="/${css}">
<style>
  body { margin: 0; font-family: system-ui, sans-serif; }
  h1 { font-size: var(--text-display); margin: 0; }
  p { font-size: var(--text-body); }
  section { padding-block: var(--space-section); }
  .hero { box-sizing: border-box; min-height: var(--fluid-screen); display: grid; gap: var(--space-gap); align-content: center; }
</style></head><body>
<main class="fluid-page">
  <section class="hero" data-fluid-fit><h1>Drawn at the frame</h1><p>Body copy.</p></section>
  <section><p>More.</p></section>
  ${body}
</main></body></html>`
}
