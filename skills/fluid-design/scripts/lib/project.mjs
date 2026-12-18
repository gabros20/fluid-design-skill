// project.mjs — find and load a project: the config, its DTCG sources, the merged token set.
//
//   findConfig(from)          nearest fluid.config.json walking up, or null
//   loadProject(path)         { config, tokens, dir, configPath, outDir, raw }
//   readDtcg(json, rootPx)    the fluid tokens in one DTCG document
//   writeDtcgToken(doc, …)    add or replace a token in a DTCG document (fluid add)
//   canonicaliseDtcg(doc, …)  rewrite min/max tokens to $value + phone (fluid migrate)
//   patchDtcgText(text, edits) apply those edits to the file's text, changing nothing else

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
/** The role a token gets when its file names none. */
export const defaultRoleFor = (name) => (TEXT_GROUPS.test(name) ? 'copy' : 'space')

/**
 * Dimension tokens with `$extensions.fluid` in a DTCG document (2025.10 or the older string
 * form). The name is the token path joined with `-`; `$type` may be inherited from a group.
 *
 * The shape: `$value` is the size at the desktop frame, `$extensions.fluid.phone` (and `tablet`)
 * the size at those frames, `role` optional. A clamp-style token, `$extensions.fluid.min` / `max`
 * (the shape of hand-written token scripts), is read as phone = min, desktop = max: the same two
 * points. Its `$value` is then ignored, and `minVw` / `maxVw` must match the config's phone and
 * frame widths. `info.legacy` lists the names in that shape, `info.widths` their declared widths.
 */
export function readDtcg(doc, rootPx, file = 'tokens', info = { legacy: [], widths: [] }) {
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
      const clampShape = ext.min !== undefined || ext.max !== undefined
      if (clampShape && (ext.phone !== undefined || ext.min === undefined || ext.max === undefined)) {
        throw new ConfigError([`${where}: $extensions.fluid has ${ext.phone !== undefined ? 'both phone and min/max' : 'only one of min and max'}; use $value + phone (or min + max)`])
      }
      out[name] = {
        role: ext.role ?? defaultRoleFor(name),
        desktop: clampShape ? px(ext.max, rootPx, `${where} max`) : px(node.$value, rootPx, where),
        phone: clampShape ? px(ext.min, rootPx, `${where} min`) : ext.phone === undefined ? undefined : px(ext.phone, rootPx, `${where} phone`),
        ...(ext.tablet !== undefined ? { tablet: px(ext.tablet, rootPx, `${where} tablet`) } : {}),
      }
      if (out[name].phone === undefined) out[name].phone = out[name].desktop
      if (clampShape) info.legacy.push(name)
      if (ext.minVw !== undefined || ext.maxVw !== undefined) info.widths.push({ name, where, minVw: ext.minVw, maxVw: ext.maxVw })
      return
    }
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) visit(v, [...path, k], t)
  }
  visit(doc, [], undefined)
  return out
}

/** How a DTCG document writes dimensions: the 2025.10 object form or the older string, px or rem. */
function dtcgStyle(doc) {
  let found
  const visit = (node, type) => {
    if (found || !node || typeof node !== 'object') return
    const t = node.$type ?? type
    if ('$value' in node) {
      if (t === 'dimension') {
        const v = node.$value
        if (v && typeof v === 'object' && v.unit) found = { object: true, unit: v.unit }
        else if (typeof v === 'string' && /(px|rem)$/.test(v)) found = { object: false, unit: v.endsWith('rem') ? 'rem' : 'px' }
      }
      return
    }
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) visit(v, t)
  }
  visit(doc, undefined)
  return found ?? { object: true, unit: 'px' }
}

const dim = (pxValue, style, rootPx) => {
  const value = style.unit === 'rem' ? Math.round((pxValue / rootPx) * 10000) / 10000 : pxValue
  return style.object ? { value, unit: style.unit } : `${value}${style.unit}`
}

/** The group a token name belongs in: the deepest existing group whose path prefixes the name. */
function placeFor(doc, name) {
  const parts = name.split('-')
  let node = doc
  let i = 0
  const path = []
  while (i < parts.length - 1) {
    // a group key may itself contain dashes ("font-size"): try the longest key first
    let step = 0
    for (let j = parts.length - 1; j > i; j--) {
      const key = parts.slice(i, j).join('-')
      const child = node[key]
      if (child && typeof child === 'object' && !('$value' in child)) {
        node = child
        path.push(key)
        step = j - i
        break
      }
    }
    if (!step) break
    i += step
  }
  return { group: node, key: parts.slice(i).join('-'), path }
}

/** The path of a fluid token in a document, or null. */
function findToken(doc, name) {
  let hit = null
  const visit = (node, path, type) => {
    if (hit || !node || typeof node !== 'object') return
    const t = node.$type ?? type
    if ('$value' in node) {
      if (t === 'dimension' && node.$extensions?.fluid && path.join('-').toLowerCase() === name) hit = { node, path }
      return
    }
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) visit(v, [...path, k], t)
  }
  visit(doc, [], undefined)
  return hit
}

const inheritedType = (doc, group) => {
  let found
  const visit = (node, type) => {
    if (found !== undefined || !node || typeof node !== 'object') return
    const t = node.$type ?? type
    if (node === group) return void (found = t)
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) visit(v, t)
  }
  visit(doc, undefined)
  return found
}

/** A token in the document's own shape: `$value` the desktop size, `phone` / `tablet` / `role` in
 * `$extensions.fluid`. Replaces the token of that name if there is one (keeping its description and
 * any extension keys fluid-design does not own), else adds it to the deepest matching group.
 * Mutates `doc` and returns the edit for `patchDtcgText`: { path, value, created }. */
export function writeDtcgToken(doc, name, token, rootPx, defaultRole) {
  const style = dtcgStyle(doc)
  const hit = findToken(doc, name)
  const fluid = {
    phone: dim(token.phone, style, rootPx),
    ...(token.tablet !== undefined ? { tablet: dim(token.tablet, style, rootPx) } : {}),
    ...(token.role !== defaultRole ? { role: token.role } : {}),
  }
  if (hit) {
    const { phone, tablet, role, min, max, minVw, maxVw, ...other } = hit.node.$extensions.fluid
    hit.node.$value = dim(token.desktop, style, rootPx)
    hit.node.$extensions = { ...hit.node.$extensions, fluid: { ...fluid, ...other } }
    return { path: hit.path, value: hit.node, created: false }
  }
  const { group, key, path } = placeFor(doc, name)
  group[key] = {
    ...(inheritedType(doc, group) === 'dimension' ? {} : { $type: 'dimension' }),
    $value: dim(token.desktop, style, rootPx),
    $extensions: { fluid },
  }
  return { path: [...path, key], value: group[key], created: true }
}

// ── editing the file's text, so a token edit changes those lines and nothing else ──

/** Spans of a JSON text: objects keep their keys in file order (JavaScript objects do not:
 * "0" sorts before "$type"). Node: { start, end, entries?: [{ key, keyStart, node }] }. */
function spans(text) {
  let i = 0
  const ws = () => { while (/\s/.test(text[i])) i++ }
  const str = () => {
    const start = i++
    while (text[i] !== '"') i += text[i] === '\\' ? 2 : 1
    i++
    return { start, end: i, value: JSON.parse(text.slice(start, i)) }
  }
  const val = () => {
    ws()
    const start = i
    if (text[i] === '{') {
      i++
      const entries = []
      ws()
      if (text[i] === '}') return { start, end: ++i, entries }
      for (;;) {
        ws()
        const k = str()
        ws()
        i++ // :
        const node = val()
        entries.push({ key: k.value, keyStart: k.start, node })
        ws()
        if (text[i++] === '}') return { start, end: i, entries }
      }
    }
    if (text[i] === '[') {
      i++
      ws()
      if (text[i] === ']') return { start, end: ++i }
      for (;;) {
        val()
        ws()
        if (text[i++] === ']') return { start, end: i }
      }
    }
    if (text[i] === '"') return str()
    while (i < text.length && !/[\s,}\]]/.test(text[i])) i++
    return { start, end: i }
  }
  return val()
}

const inline = (v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? (Object.keys(v).length ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }` : '{}')
  : Array.isArray(v) ? `[${v.map(inline).join(', ')}]` : JSON.stringify(v))

const lineIndent = (text, at) => /^[ \t]*/.exec(text.slice(text.lastIndexOf('\n', at - 1) + 1))[0]

/** A token's text: one line if the token it replaces was one line (or the group is written that
 * way), else one key per line with each value inline, at the token's indent. */
function tokenText(value, oneLine, indent, step) {
  if (oneLine) return inline(value)
  return `{\n${Object.entries(value).map(([k, v]) => `${indent}${step}${JSON.stringify(k)}: ${inline(v)}`).join(',\n')}\n${indent}}`
}

/** Apply `writeDtcgToken` edits to the file's text. Everything outside the edited tokens is kept
 * byte for byte: key order, line breaks, alignment, the trailing newline. */
export function patchDtcgText(text, edits) {
  const root = spans(text)
  const at = (path) => path.reduce((n, key) => n?.entries?.find((e) => e.key === key)?.node, root)
  const step = /^[ \t]+(?=")/m.exec(text)?.[0] ?? '  '
  const patches = []
  for (const e of edits) {
    if (!e.created) {
      const n = at(e.path)
      const oneLine = !text.slice(n.start, n.end).includes('\n')
      patches.push([n.start, n.end, tokenText(e.value, oneLine, lineIndent(text, n.start), step)])
      continue
    }
    const group = at(e.path.slice(0, -1))
    const key = JSON.stringify(e.path.at(-1))
    const last = group.entries.at(-1)
    if (!last) {
      const indent = lineIndent(text, group.start)
      patches.push([group.start, group.end, `{\n${indent}${step}${key}: ${tokenText(e.value, true, indent + step, step)}\n${indent}}`])
      continue
    }
    const groupOneLine = !text.slice(group.start, group.end).includes('\n')
    const indent = lineIndent(text, last.keyStart)
    // a sibling written over several lines sets the style for the new token
    const sibling = group.entries.findLast((x) => x.node.entries?.some((y) => y.key === '$value'))
    const oneLine = groupOneLine || !sibling || !text.slice(sibling.node.start, sibling.node.end).includes('\n') || !e.value.$extensions
    const body = tokenText(e.value, oneLine || groupOneLine, indent, step)
    patches.push([last.node.end, last.node.end, groupOneLine ? `, ${key}: ${body}` : `,\n${indent}${key}: ${body}`])
  }
  let out = text
  for (const [a, b, t] of patches.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + t + out.slice(b)
  JSON.parse(out) // a patch that broke the JSON is a bug here, not in the file
  return out
}

/** Rewrite every clamp-style token (`min` / `max`) to the shape `fluid add` writes.
 * Returns { names, edits } for `patchDtcgText`. */
export function canonicaliseDtcg(doc, rootPx, file = 'tokens') {
  const info = { legacy: [], widths: [] }
  const tokens = readDtcg(doc, rootPx, file, info)
  const edits = info.legacy.map((name) => writeDtcgToken(doc, name, tokens[name], rootPx, defaultRoleFor(name)))
  return { names: info.legacy, edits }
}


export function loadProject(configPath) {
  const path = configPath ? resolvePath(configPath) : findConfig()
  if (!path || !existsSync(path)) throw new ConfigError([`no fluid.config.json here or above ${process.cwd()} (run fluid init, or pass --config)`])
  const raw = readJson(path)
  const dir = dirname(path)
  const config = normaliseConfig(raw)
  const tokens = { ...config.tokens }
  const problems = []
  const legacy = []
  for (const rel of config.source) {
    const file = resolvePath(dir, rel)
    if (!existsSync(file)) {
      problems.push(`source: ${rel} does not exist`)
      continue
    }
    const info = { legacy: [], widths: [] }
    for (const [name, t] of Object.entries(readDtcg(readJson(file), config.rootFontSize, rel, info))) {
      if (tokens[name]) problems.push(`tokens.${name}: defined in fluid.config.json and in ${rel}; keep one`)
      else if (!(t.role in config.roles)) problems.push(`${rel}: ${name} has role "${t.role}", which is not in roles`)
      else tokens[name] = t
    }
    // A clamp-style token may name the widths it was written for; they must be the config's.
    for (const w of info.widths) {
      if (w.minVw !== undefined && w.minVw !== config.phone.width) problems.push(`${w.where}: minVw ${w.minVw} but phone.width is ${config.phone.width}; the config sets the widths, so remove minVw or match it`)
      if (w.maxVw !== undefined && w.maxVw !== config.frame.width) problems.push(`${w.where}: maxVw ${w.maxVw} but frame.width is ${config.frame.width}; the config sets the widths, so remove maxVw or match it`)
    }
    legacy.push(...info.legacy.map((name) => ({ name, file: rel })))
  }
  if (problems.length) throw new ConfigError(problems)
  return { config, tokens, dir, configPath: path, outDir: resolvePath(dir, config.output.dir), raw, legacy }
}
