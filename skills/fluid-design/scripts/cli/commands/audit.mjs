// audit.mjs — two commands over the same rules:
//   fluid audit [dir] [--json]   every finding in a project's own CSS and components
//   fluid check [--verbose]      config, generated files and the audit's errors, for CI

import { resolve as resolvePath, relative } from 'node:path'
import { existsSync } from 'node:fs'
import { auditDir, RULES } from '../../lib/audit.mjs'
import { findConfig } from '../../lib/project.mjs'
import { project, diffOutput } from '../files.mjs'
import { c, fail } from '../ui.mjs'

function knownFluid(p) {
  return new Set(p ? Object.keys(p.tokens).map((n) => `${p.config.output.prefix}${n}`).filter((n) => n.startsWith('fluid-')) : [])
}

export function runAudit(dir, p) {
  const skip = p ? [p.outDir] : []
  const lengths = new Set(p ? Object.keys(p.tokens).map((n) => `${p.config.output.prefix}${n}`) : [])
  return auditDir(dir, { skip, known: knownFluid(p), lengths })
}

export function printFindings(findings, { verbose = true } = {}) {
  const seen = new Set()
  for (const f of findings) {
    const mark = f.level === 'error' ? c.red('error') : c.yellow('warn ')
    console.log(`${mark} ${f.file}:${f.line}  ${c.bold(f.rule)}  ${c.dim(f.detail)}`)
    if (verbose && !seen.has(f.rule)) {
      seen.add(f.rule)
      console.log(c.dim(`       why: ${RULES[f.rule].why}\n       fix: ${RULES[f.rule].fix}`))
    }
  }
}

export function cmdAudit(flags, args) {
  const dir = resolvePath(args[0] ?? '.')
  if (!existsSync(dir)) fail(`${args[0]}: no such folder`, 2)
  const cfg = flags.config ?? findConfig(dir)
  const p = cfg ? project({ ...flags, config: cfg }) : null
  const findings = runAudit(dir, p)
  if (flags.json) return void console.log(JSON.stringify(findings, null, 2))
  printFindings(findings)
  const errors = findings.filter((f) => f.level === 'error').length
  console.log(`${findings.length ? '' : `${c.green('✓')} `}${errors} error${errors === 1 ? '' : 's'}, ${findings.length - errors} warning${findings.length - errors === 1 ? '' : 's'} in ${relative(process.cwd(), dir) || '.'}`)
  if (errors) process.exitCode = 1
}

export function cmdCheck(flags) {
  const p = project(flags)
  let bad = 0
  console.log(`${c.green('✓')} fluid.config.json: ${p.config.mode} mode, frame ${p.config.frame.width}×${p.config.frame.height}, phone ${p.config.phone.width}, ${Object.keys(p.tokens).length} tokens`)
  if (p.legacy.length) console.log(`${c.yellow('!')} ${p.legacy.length} token${p.legacy.length === 1 ? '' : 's'} in the min/max shape (${[...new Set(p.legacy.map((l) => l.file))].join(', ')}): read as phone = min, desktop = max. ${c.bold('fluid migrate --write')} rewrites them to $value + phone.`)
  const rows = diffOutput(p).filter((r) => r.state !== 'ok')
  if (rows.length) {
    bad++
    for (const r of rows) console.log(`${c.red('✗')} ${relative(process.cwd(), resolvePath(p.outDir, r.rel))}: ${r.state} (run fluid generate)`)
  } else console.log(`${c.green('✓')} generated files are current`)
  const findings = runAudit(p.dir, p)
  const errors = findings.filter((f) => f.level === 'error')
  if (errors.length) {
    bad++
    printFindings(errors, { verbose: !!flags.verbose })
  }
  const warns = findings.length - errors.length
  console.log(`${errors.length ? c.red('✗') : c.green('✓')} audit: ${errors.length} error${errors.length === 1 ? '' : 's'}, ${warns} warning${warns === 1 ? '' : 's'}${warns ? ' (fluid audit lists them)' : ''}`)
  if (bad) process.exitCode = 1
}
