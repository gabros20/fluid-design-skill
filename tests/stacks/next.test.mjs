// The Next.js stack (references/stack-next.md): Next 16 App Router, Tailwind 4 through
// @tailwindcss/postcss with the generated theme, a CSS Module, FluidHead.tsx in the root layout, a
// static export. Needs `npm install` in tests/stacks/next (npm run test:stacks does it).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { stack, shippedCss } from './stack.mjs'

const { dir } = stack({ name: 'next', build: ['npx', 'next', 'build'], served: 'out', prefix: 'fluid-' })

test('next: Tailwind utilities write the var() (resolved where the element is), the module reads the tokens', () => {
  const css = shippedCss(join(dir, 'out'))
  for (const s of ['.text-display{font-size:var(--fluid-text-display)}', '.py-section{padding-block:var(--fluid-space-section)}', '.min-h-fluid-screen{min-height:var(--fluid-screen)}', 'padding:var(--fluid-space-card)']) assert.ok(css.includes(s), s)
  assert.match(css, /@media\(min-width:1024px\)\{\.fluid-desktop\\:grid-cols-3/, 'the fluid-desktop variant is the 1024 band')
})
