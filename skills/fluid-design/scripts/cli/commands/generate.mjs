// generate.mjs — fluid generate [--check] [--watch] [--dry] [--force]

import { watch } from 'node:fs'
import { relative, join, dirname } from 'node:path'
import { project, writeOutput, diffOutput } from '../files.mjs'
import { c, CliError } from '../ui.mjs'

const show = (p, rel) => relative(process.cwd(), join(p.outDir, rel)) || rel

export function cmdGenerate(flags) {
  const p = project(flags)
  if (flags.check) {
    const bad = diffOutput(p).filter((r) => r.state !== 'ok')
    if (!bad.length) return void console.log(`${c.green('✓')} ${relative(process.cwd(), p.outDir) || '.'} matches fluid.config.json`)
    for (const r of bad) console.log(`${c.red('✗')} ${show(p, r.rel)}: ${r.state}`)
    console.log(`Run ${c.bold('fluid generate')}.`)
    process.exitCode = 1
    return
  }
  const changed = writeOutput(p, { force: !!flags.force, dry: !!flags.dry })
  const verb = flags.dry ? 'would write' : 'wrote'
  if (!changed.length) console.log(`${c.green('✓')} up to date (${Object.keys(p.tokens).length} tokens, ${p.config.mode} mode)`)
  for (const r of changed) console.log(`${c.green('✓')} ${r.state === 'orphan' ? (flags.dry ? 'would delete' : 'deleted') : verb} ${show(p, r.rel)}`)
}

export function cmdWatch(flags) {
  const p = project(flags)
  const run = () => {
    try {
      cmdGenerate({ ...flags, watch: false })
    } catch (err) {
      console.error(err instanceof CliError ? err.message : String(err))
    }
  }
  run()
  const files = [p.configPath, ...p.config.source.map((s) => join(dirname(p.configPath), s))]
  let timer = null
  for (const f of files) watch(f, () => {
    clearTimeout(timer)
    timer = setTimeout(run, 80)
  })
  console.log(c.dim(`watching ${files.map((f) => relative(process.cwd(), f)).join(', ')} (Ctrl-C to stop)`))
}
