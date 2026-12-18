// project.mjs — find and load a project: the config, its DTCG sources, the merged token set.
//
//   findConfig(from)          nearest fluid.config.json walking up, or null
//   loadProject(path)         { config, tokens, dir, configPath, outDir, raw }
//   readDtcg(json, rootPx)    the fluid tokens in one DTCG document

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve as resolvePath } from 'node:path'
import { ConfigError, normaliseConfig, TOKEN_NAME } from './spec.mjs'

export function findConfig(from = process.cwd()) {
  let dir = resolvePath(from)
  for (;;) {
    const f = join(dir, 'fluid.config.json')
    if (existsSync(f)) return f
    const up = dirname(dir)
    if (up === dir) return null
    dir = up
  }
}

/** JSON that tolerates a byte-order mark and CRLF, with the file named in the error. */
export function readJson(path) {
  const text = readFileSync(path, 'utf8').replace(/^﻿/, '')
  try {
    return JSON.parse(text)
  } catch (err) {
    throw new ConfigError([`${path}: not valid JSON (${err.message})`])
  }
}

const px = (v, rootPx, where) => {
  if (typeof v === 'number') return v
  if (typeof v === 'string') {
    const m = /^(-?\d*\.?\d+)(px|rem)$/.exec(v.trim())
    if (m) return m[2] === 'rem' ? Number(m[1]) * rootPx : Number(m[1])
  }
  if (v && typeof v === 'object' && typeof v.value === 'number' && (v.unit === 'px' || v.unit === 'rem')) return v.unit === 'rem' ? v.value * rootPx : v.value
  throw new ConfigError([`${where}: expected a px or rem dimension, got ${JSON.stringify(v)}`])
}

const TEXT_GROUPS = /^(text|font|type|step|fs|size)(-|$)/

/** Dimension tokens with `$extensions.fluid` in a DTCG document (2025.10 or the older string
 * form). The name is the token path joined with `-`; `$type` may be inherited from a group. */
export function readDtcg(doc, rootPx, file = 'tokens') {
  const out = {}
  const visit = (node, path, type) => {
    if (!node || typeof node !== 'object') return
    const t = node.$type ?? type
    if ('$value' in node) {
      const ext = node.$extensions?.fluid
      if (!ext || t !== 'dimension') return
      const name = path.join('-').toLowerCase()
      const where = `${file}: ${path.join('.')}`
      if (!TOKEN_NAME.test(name)) throw new ConfigError([`${where}: the name "${name}" is not lower-case words joined by -`])
      out[name] = {
        role: ext.role ?? (TEXT_GROUPS.test(name) ? 'copy' : 'space'),
        desktop: px(node.$value, rootPx, where),
        phone: ext.phone === undefined ? undefined : px(ext.phone, rootPx, `${where} phone`),
        ...(ext.tablet !== undefined ? { tablet: px(ext.tablet, rootPx, `${where} tablet`) } : {}),
      }
      if (out[name].phone === undefined) out[name].phone = out[name].desktop
      return
    }
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) visit(v, [...path, k], t)
  }
  visit(doc, [], undefined)
  return out
}

export function loadProject(configPath) {
  const path = configPath ? resolvePath(configPath) : findConfig()
  if (!path || !existsSync(path)) throw new ConfigError([`no fluid.config.json here or above ${process.cwd()} (run fluid init, or pass --config)`])
  const raw = readJson(path)
  const dir = dirname(path)
  const config = normaliseConfig(raw)
  const tokens = { ...config.tokens }
  const problems = []
  for (const rel of config.source) {
    const file = resolvePath(dir, rel)
    if (!existsSync(file)) {
      problems.push(`source: ${rel} does not exist`)
      continue
    }
    for (const [name, t] of Object.entries(readDtcg(readJson(file), config.rootFontSize, rel))) {
      if (tokens[name]) problems.push(`tokens.${name}: defined in fluid.config.json and in ${rel}; keep one`)
      else if (!(t.role in config.roles)) problems.push(`${rel}: ${name} has role "${t.role}", which is not in roles`)
      else tokens[name] = t
    }
  }
  if (problems.length) throw new ConfigError(problems)
  return { config, tokens, dir, configPath: path, outDir: resolvePath(dir, config.output.dir), raw }
}
