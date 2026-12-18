// compile.test.mjs — the generated Sass and Tailwind files through the real compilers.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { project, TOKENS } from './helpers.mjs'

// `@use 'fluid'` is the output folder: Sass loads its _index.scss. (Vite and Turbopack resolve
// 'fluid/fluid' to fluid.css first; tests/stacks builds both.)
test('Sass: token(), k(), the band mixins, and a compile error on an unknown token', async () => {
  const sass = await import('sass')
  const warnings = []
  const logger = { warn: (m) => warnings.push(m), debug: () => {} }
  const { dir } = project({ tokens: TOKENS, tablet: { width: 834, from: 600 }, output: { styling: 'scss' } })
  const ok = sass.compileString(`@use 'fluid' as fluid;
.h { font-size: fluid.token(text-display); margin: fluid.k(12); padding: fluid.token(gutter); }
.p { @include fluid.desktop { gap: fluid.token(space-gap); } @include fluid.phone { gap: 0; } @include fluid.tablet { gap: 1px; } }`, { loadPaths: [dir], logger }).css
  assert.deepEqual(warnings, [], 'no Sass deprecation warnings')
  assert.match(ok, /font-size: var\(--text-display\)/)
  assert.match(ok, /margin: calc\(12 \* var\(--fluid-k\)\)/)
  assert.match(ok, /padding: var\(--fluid-gutter\)/)
  assert.match(ok, /@media \(min-width: 1024px\)/)
  assert.match(ok, /@media \(max-width: 1023\.98px\)/)
  assert.match(ok, /@media \(min-width: 600px\) and \(max-width: 1023\.98px\)/)
  assert.throws(() => sass.compileString(`@use 'fluid' as fluid; .x { font-size: fluid.token(text-dispaly); }`, { loadPaths: [dir] }), /no token "text-dispaly"/)
  assert.throws(() => sass.compileString(`@use 'fluid' as fluid; .x { margin: fluid.k(12px); }`, { loadPaths: [dir] }), /without a unit/)
  const silent = sass.compileString(`@use 'fluid';`, { loadPaths: [dir] }).css
  assert.equal(silent.trim(), '', '_index.scss writes no CSS of its own')
})

test('Tailwind v4: theme utilities read the tokens, variants use the bands, fluid.css is imported', async () => {
  const { compile } = await import('@tailwindcss/node')
  const { dir } = project({ tokens: { ...TOKENS, 'hero-height': { desktop: 700, phone: 420 } }, output: { styling: 'tailwind', prefix: 'fluid-' } }, {}, { inRepo: true })
  const entry = '@import "tailwindcss";\n@import "./fluid/tailwind.css";\n'
  writeFileSync(join(dir, 'app.css'), entry)
  const compiler = await compile(entry, { base: dir, onDependency: () => {} })
  const css = compiler.build(['text-display', 'text-body', 'p-section', 'gap-gap', 'h-hero-height', 'px-fluid-gutter', 'min-h-fluid-screen', 'fluid-desktop:text-display', 'fluid-phone:p-gap', 'text-sm', 'h-screen'])
  assert.match(css, /\.text-display \{[^}]*font-size: var\(--fluid-text-display\)/)
  assert.match(css, /\.p-section \{[^}]*padding: var\(--fluid-space-section\)/)
  assert.match(css, /\.gap-gap \{[^}]*gap: var\(--fluid-space-gap\)/)
  assert.match(css, /\.h-hero-height \{[^}]*height: var\(--fluid-hero-height\)/)
  assert.match(css, /\.px-fluid-gutter \{[^}]*padding-inline: var\(--fluid-gutter\)/)
  assert.match(css, /\.min-h-fluid-screen \{[^}]*min-height: var\(--fluid-screen\)/)
  assert.match(css, /\.h-screen \{[^}]*height: 100vh/, 'Tailwind\'s own h-screen is untouched')
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*font-size: var\(--fluid-text-display\)/)
  assert.match(css, /@property --fluid-text-display/)
  assert.match(css, /\[data-fluid-fit\]/)
  assert.match(css, /--fluid-text-display: clamp\(/)
  assert.match(css, /\.text-sm/, 'the default scale is still there')
})

test('CSS Modules: a module reads the global tokens as is', () => {
  const { dir } = project({ tokens: TOKENS, output: { styling: 'modules', framework: 'next' } })
  const readme = readFileSync(join(dir, 'fluid/README.md'), 'utf8')
  assert.match(readme, /\*\.module\.css/)
  assert.match(readme, /never from a module/)
})
