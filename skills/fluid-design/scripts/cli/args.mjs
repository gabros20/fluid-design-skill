// args.mjs — argument parsing and validation shared by the commands.

import { fail } from './ui.mjs'

/** --flag value, --flag=value, --flag (true), --no-flag (false). A repeated flag keeps the last. */
export function parse(argv) {
  const out = { _: [], flags: {} }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--') {
      out._.push(...argv.slice(i + 1))
      break
    }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=')
      if (eq > 2) {
        out.flags[a.slice(2, eq)] = a.slice(eq + 1)
        continue
      }
      const key = a.slice(2)
      if (key.startsWith('no-')) {
        out.flags[key.slice(3)] = false
        continue
      }
      const next = argv[i + 1]
      if (next !== undefined && !next.startsWith('--')) {
        out.flags[key] = next
        i++
      } else out.flags[key] = true
    } else out._.push(a)
  }
  return out
}

export function parseWxH(s, what = 'a window') {
  const m = /^(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)$/i.exec(String(s ?? ''))
  if (!m) fail(`expected ${what} like 1440x900, got ${JSON.stringify(s)}`, 2)
  return [Number(m[1]), Number(m[2])]
}

export function posInt(v, flag) {
  const n = Number(v)
  if (!Number.isInteger(n) || n <= 0) fail(`--${flag} wants a whole number of px, got ${JSON.stringify(v)}`, 2)
  return n
}

export function factor(v, flag, lo, hi) {
  if (v === undefined) return undefined
  const n = Number(v)
  if (!Number.isFinite(n) || n < lo || n > hi) fail(`--${flag} wants a number between ${lo} and ${hi}, got ${JSON.stringify(v)}`, 2)
  return n
}

export function oneOf(v, list, flag) {
  if (v === undefined) return undefined
  if (!list.includes(v)) fail(`--${flag} is one of ${list.join(', ')}, got ${JSON.stringify(v)}`, 2)
  return v
}
