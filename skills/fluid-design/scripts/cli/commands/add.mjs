// add.mjs — fluid add <name> <desktop>[/<phone>[/<tablet>]] [--role display|copy|space|…]
// Adds (or with --force replaces) a token in fluid.config.json, then regenerates.

import { writeFileSync } from 'node:fs'
import { readJson } from '../../lib/project.mjs'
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
  const raw = readJson(p.configPath)
  raw.tokens ??= {}
  if (p.tokens[name] && !flags.force) fail(`${name} exists (${p.tokens[name].desktop}/${p.tokens[name].phone}). --force replaces it.`, 2)
  const role = flags.role ?? (/^(text|type|font)-/.test(name) ? 'copy' : 'space')
  if (!(role in p.config.roles)) fail(`--role ${role}: not a role (${Object.keys(p.config.roles).join(', ')})`, 2)
  const [desktop, phone = desktop, tablet] = nums
  if (tablet !== undefined && !p.config.tablet) fail('a tablet size needs a tablet frame in fluid.config.json ("tablet": { "width": 834, "from": 600 })', 2)
  raw.tokens[name] = { role, desktop, phone, ...(tablet !== undefined ? { tablet } : {}) }
  writeFileSync(p.configPath, prettyJson(raw) + '\n')
  console.log(`${c.green('✓')} ${name}: ${role}, ${desktop} desktop / ${phone} phone${tablet !== undefined ? ` / ${tablet} tablet` : ''}`)
  cmdGenerate({ config: p.configPath })
}
