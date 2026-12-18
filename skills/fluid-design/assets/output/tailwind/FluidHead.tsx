// fluid-design 3.0.0 · GENERATED from fluid.config.json (frame mode, frame 1680×1050, phone 390) — do not edit. Run `fluid generate`.
// Browser-zoom compensation (references/accessibility.md). Render it first in <head> in
// app/layout.tsx: <head><FluidHead nonce={nonce} /></head>. A server component: no 'use client'.
// Under a hash-based CSP, allow FLUID_ZOOM_SHA256 (./zoom.js) in script-src instead of a nonce.
import { FLUID_ZOOM_INLINE } from './zoom.js'

export function FluidHead({ nonce }: { nonce?: string }) {
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: FLUID_ZOOM_INLINE }} />
}
