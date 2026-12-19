// add.mjs — fluid add <name> <desktop>[/<phone>[/<tablet>]] [--role display|copy|space|…]
// Adds (or with --force replaces) a token, then regenerates. With DTCG sources the token is written
// where the project keeps its sizes: into the source file that already holds it, else the first one
// ($value the desktop size, $extensions.fluid.phone / tablet / role). Without sources it goes in
// fluid.config.json.

import { readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { defaultRoleFor, patchDtcgText, readDtcg, readJson, writeDtcgToken } from '../../lib/project.mjs'
import { TOKEN_NAME } from '../../lib/spec.mjs'
import { project } from '../files.mjs'
import { cmdGenerate } from './generate.mjs'
import { c, fail, prettyJson } from '../ui.mjs'

export function cmdAdd(flags, args) {
  const [name, sizes] = args
  if (!name || !sizes) fail('fluid add <name> <desktop>[/<phone>[/<tablet>]] [--role display|copy|space], e.g. fluid add text-hero 120/48 --role display', 2)
  if (!TOKEN_NAME.test(name)) fail(`${name}: a token name is lower-case words joined by - (text-hero, space-card)`, 2)
  const nums = String(sizes).split('/').map((x) => Number(x.replace(/px$/, '')))
  if (nums.some((n) => !Number.isFinite(n) || n < 0) || nums.length > 3) fail(`${sizes}: expected drawn px as desktop/phone/tablet, e.g. 120/48`, 2)
  const p = project(flags)
  if (p.tokens[name] && !flags.force) fail(`${name} exists (${p.tokens[name].desktop}/${p.tokens[name].phone}). --force replaces it.`, 2)
  const role = flags.role ?? (p.tokens[name]?.role ?? defaultRoleFor(name))
  if (!(role in p.config.roles)) fail(`--role ${role}: not a role (${Object.keys(p.config.roles).join(', ')})`, 2)
  const [desktop, phone = desktop, tablet] = nums
  if (tablet !== undefined && !p.config.tablet) fail('a tablet size needs a tablet frame in fluid.config.json ("tablet": { "width": 834, "from": 600 })', 2)
  const token = { role, desktop, phone, ...(tablet !== undefined ? { tablet } : {}) }

  let where = 'fluid.config.json'
  if (p.config.source.length && !p.config.tokens[name]) {
    // the file that already has it, else the first source
    const rel = p.config.source.find((f) => name in readDtcg(readJson(join(p.dir, f)), p.config.rootFontSize, f)) ?? p.config.source[0]
    const file = join(p.dir, rel)
    const text = readFileSync(file, 'utf8')
    const edit = writeDtcgToken(readJson(file), name, token, p.config.rootFontSize, defaultRoleFor(name))
    writeFileSync(file, patchDtcgText(text, [edit]))
    where = relative(process.cwd(), file).split(sep).join('/') || rel
  } else {
    const raw = readJson(p.configPath)
    raw.tokens ??= {}
    raw.tokens[name] = token
    writeFileSync(p.configPath, prettyJson(raw) + '\n')
  }
  console.log(`${c.green('✓')} ${name}: ${role}, ${desktop} desktop / ${phone} phone${tablet !== undefined ? ` / ${tablet} tablet` : ''} → ${where}`)
  cmdGenerate({ config: p.configPath })
}
