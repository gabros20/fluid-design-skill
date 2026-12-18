// The Astro stack (references/stack-astro.md): Astro 7 with Sass (`@use` of the output folder) and a
// CSS Module, security.csp on so FluidHead.astro must add its hash. Needs `npm install` in
// tests/stacks/astro (npm run test:stacks does it).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { stack } from './stack.mjs'

const { dir } = stack({ name: 'astro', build: ['npx', 'astro', 'build', '--silent'], served: 'dist' })

test('astro: the CSP meta lists the zoom script hash, and the CSS Module read the tokens', () => {
  const html = readFileSync(join(dir, 'dist/index.html'), 'utf8')
  const { FLUID_ZOOM_SHA256 } = { FLUID_ZOOM_SHA256: readFileSync(join(dir, 'src/styles/fluid/zoom.js'), 'utf8').match(/FLUID_ZOOM_SHA256 = '([^']+)'/)[1] }
  const csp = html.match(/http-equiv="content-security-policy" content="([^"]+)"/i)?.[1] ?? ''
  assert.ok(csp.includes(FLUID_ZOOM_SHA256), `CSP has ${FLUID_ZOOM_SHA256}`)
  assert.match(html, /padding:var\(--space-card\)/, 'the module class reads --space-card')
})
