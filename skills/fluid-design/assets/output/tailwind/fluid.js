// fluid-design 3.1.1 · GENERATED from fluid.config.json (frame mode, frame 1680×1050, phone 390) — do not edit. Run `fluid generate`.
// fluid.js — the frame numbers and the current sizes in px, for code that needs a number:
// a GSAP distance, a ScrollTrigger end, a canvas. CSS needs none of this.
//
//   import { px, k, DESKTOP_QUERY } from './fluid/fluid.js'
//   gsap.to(el, { x: () => k(240) })                 240 drawn px, re-read on refresh
//   const gap = px('space-gap', el)                  a token where el is (inside [data-fluid-fit]: the fit value)

export const MODE = 'frame'
export const FRAME = Object.freeze({ width: 1680, height: 1050 })
export const PHONE = Object.freeze({ width: 390 })
export const TABLET = null
export const DESKTOP_FROM = 1024
export const DESKTOP_QUERY = '(min-width: 1024px)'
export const PHONE_QUERY = '(max-width: 1023.98px)'
export const TOKENS = Object.freeze(["text-display","text-heading","text-title","text-lead","text-body","text-small","space-section","space-block","space-gap","space-stack"])

const PREFIX = 'fluid-'
/** @type {Record<string, string>} */
const SYSTEM = {"gutter":"--fluid-gutter","screen":"--fluid-screen","k":"--fluid-k"}

/** @param {string} name */
function prop(name) {
  if (SYSTEM[name]) return SYSTEM[name]
  if (TOKENS.indexOf(name) < 0) throw new Error('fluid: no token "' + name + '" (known: ' + TOKENS.join(', ') + ', gutter, screen, k)')
  return '--' + PREFIX + name
}

/** A token's current value in px where `el` is (default: the root). The tokens are registered
 * lengths, so the computed value is already px; where @property is missing, a probe measures it.
 * @param {string} name @param {Element} [el] @returns {number} */
export function px(name, el) {
  const target = el || document.documentElement
  const p = prop(name)
  const v = getComputedStyle(target).getPropertyValue(p).trim()
  if (/^-?\d*\.?\d+px$/.test(v)) return parseFloat(v)
  const probe = document.createElement('span')
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;margin-left:var(' + p + ')'
  target.appendChild(probe)
  const out = parseFloat(getComputedStyle(probe).marginLeft) || 0
  probe.remove()
  return out
}

/** `n` drawn px at the current scale: n × --fluid-k.
 * @param {number} n @param {Element} [el] @returns {number} */
export function k(n, el) {
  return n * px('k', el)
}
