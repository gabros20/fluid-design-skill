// migrate.mjs — fluid migrate [--write]: convert a fluid-design 2 project to 3, and rewrite DTCG
// size tokens written in the min/max (clamp) shape to $value + $extensions.fluid.phone.
// Without --write it prints the new config, the notes and the unit uses; with --write it saves the
// config (the old one kept as fluid.config.v2.json), rewrites the 1:1 unit uses and generates.

import { copyFileSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { canonicaliseDtcg, findConfig, patchDtcgText, readJson, loadProject } from '../../lib/project.mjs'
import { isOld, migrateConfig, readV2Settings, rewriteUnits } from '../../lib/migrate.mjs'
import { isSkippedDir } from '../../lib/skip-dirs.mjs'
import { writeOutput } from '../files.mjs'
import { c, fail, prettyJson } from '../ui.mjs'

function sources(root, outDir) {
  const out = []
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const abs = join(d, name)
      const st = statSync(abs)
      if (st.isDirectory()) {
        if (!isSkippedDir(name, abs) && abs !== outDir) walk(abs)
      } else if (/\.(css|scss|sass|astro|vue|svelte|html|tsx|jsx|ts|js)$/.test(name) && st.size < 2_000_000) out.push(relative(root, abs).split(sep).join('/'))
    }
  }
  walk(root)
  return out
}

export function cmdMigrate(flags) {
  const path = flags.config ?? findConfig()
  if (!path) fail('No fluid.config.json here or above.', 2)
  const raw = readJson(path)
  if (!isOld(raw)) return migrateTokenShape(path, raw, flags)
  const root = join(path, '..')
  const outDir = join(root, raw.output?.dir ?? 'src/styles/fluid')
  const files = sources(root, outDir)
  const settings = readV2Settings(files.filter((f) => /\.(css|scss|sass)$/.test(f)), root)
  const { config, notes } = migrateConfig(raw, settings)
  const roles = Object.keys(config.roles)
  const uses = []
  const rewrites = []
  for (const f of files) {
    const text = readFileSync(join(root, f), 'utf8')
    const r = rewriteUnits(text, roles)
    if (r.changed) rewrites.push([f, r.text])
    for (const n of r.needs) uses.push({ file: f, ...n })
  }
  console.log(c.bold('fluid.config.json (version 3):'))
  console.log(prettyJson(config))
  console.log(`\n${c.bold('Notes')}`)
  for (const n of notes) console.log(`- ${n}`)
  if (Object.keys(settings).length) console.log(`- Read ${Object.keys(settings).length} v2 settings from your :root (${Object.keys(settings).join(', ')}). They are in the config now; delete them from your CSS.`)
  console.log(`\n${c.bold('Units')}`)
  console.log(`- ${rewrites.length} file${rewrites.length === 1 ? '' : 's'} use var(--fluid) / var(--fluid-ui): ${flags.write ? 'rewritten to' : 'become'} var(--fluid-k).`)
  if (uses.length) {
    const groups = new Map()
    for (const u of uses) groups.set(`${u.role} ${u.n}`, [...(groups.get(`${u.role} ${u.n}`) ?? []), u.file])
    console.log(`- ${uses.length} damped type uses need a token each. One \`fluid add\` per size, then replace calc(N * var(--fluid-<role>)) with var(--<name>):`)
    for (const [k, fs] of groups) {
      const [role, n] = k.split(' ')
      console.log(`    fluid add text-${role}-${n.replace('.', '-')} ${n}/<phone px> --role ${role}   ${c.dim(`(${[...new Set(fs)].join(', ')})`)}`)
    }
  }
  if (!flags.write) return void console.log(`\nNothing written. ${c.bold('fluid migrate --write')} saves it.`)
  if (!existsSync(join(root, 'fluid.config.v2.json'))) copyFileSync(path, join(root, 'fluid.config.v2.json'))
  writeFileSync(path, prettyJson(config) + '\n')
  for (const [f, text] of rewrites) writeFileSync(join(root, f), text)
  const p = loadProject(path)
  for (const r of writeOutput(p, { force: true })) console.log(`${c.green('✓')} ${r.state === 'orphan' ? 'deleted' : 'wrote'} ${relative(process.cwd(), join(p.outDir, r.rel))}`)
  console.log(`${c.green('✓')} migrated. The old config is fluid.config.v2.json; v2-only generated files (base.css, fluid.ts, cn.ts, runtime/) are yours to delete.`)
}

/** A version 3 config: rewrite min/max tokens in its DTCG sources to the shape fluid add writes. */
function migrateTokenShape(path, raw, flags) {
  const root = join(path, '..')
  const rootPx = raw.rootFontSize ?? 16
  const changes = []
  for (const rel of raw.source ?? []) {
    const file = join(root, rel)
    if (!existsSync(file)) continue
    const text = readFileSync(file, 'utf8')
    const doc = readJson(file)
    const { names, edits } = canonicaliseDtcg(doc, rootPx, rel)
    if (names.length) changes.push({ rel, file, names, json: patchDtcgText(text, edits) })
  }
  if (!changes.length) return void console.log(`${c.green('✓')} already a version 3 config, and every source token has the $value + phone shape`)
  for (const ch of changes) console.log(`${ch.rel}: ${ch.names.length} token${ch.names.length === 1 ? '' : 's'} in the min/max shape (${ch.names.join(', ')}) ${flags.write ? 'rewritten' : 'become'}: $value = max (the desktop size), phone = min. The CSS does not change.`)
  if (!flags.write) return void console.log(`\nNothing written. ${c.bold('fluid migrate --write')} saves it.`)
  for (const ch of changes) writeFileSync(ch.file, ch.json)
  const p = loadProject(path)
  const rows = writeOutput(p, {})
  console.log(`${c.green('✓')} rewritten; generated files ${rows.length ? 'updated' : 'unchanged'}`)
}
