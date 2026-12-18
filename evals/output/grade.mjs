#!/usr/bin/env node
// grade.mjs — the scripted checks of evals/output/cases.json. Point it at a skill-creator iteration
// folder: for each case, the run `eval-<n>-<id>/with_skill` must hold `project/` (the project after
// the run). Each case's `checks` run there, and grading.json is written next to the run. The
// `assertions` that need judgement (an explanation, a reason given) stay with a reviewer.
//
//   node evals/output/grade.mjs <workspace>/iteration-N
//
// Check kinds: fluid-check and fluid-audit (exit 0), file-match / file-not-match (a regex against
// the first existing path of `a|b`), tree-match / tree-not-match (a regex against every source file
// under the first existing folder of `a|b`).

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const FLUID = join(here, '../../skills/fluid-design/bin/fluid')
const W = resolve(process.argv[2] ?? '.')
const cases = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8'))

const first = (root, alts) => alts.split('|').map((p) => join(root, p)).find((p) => existsSync(p))
function files(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...files(p))
    else if (/\.(css|scss|astro|tsx|jsx|ts|js|html|vue|svelte)$/.test(name)) out.push(p)
  }
  return out
}
function run(project, check) {
  if (check.kind === 'fluid-check' || check.kind === 'fluid-audit') {
    const r = spawnSync(process.execPath, [FLUID, check.kind.slice(6)], { cwd: project, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } })
    return [r.status === 0, (r.stdout + r.stderr).trim().split('\n').pop()]
  }
  const re = new RegExp(check.pattern)
  const negate = check.kind.endsWith('not-match')
  if (check.kind.startsWith('file')) {
    const f = first(project, check.path)
    if (!f) return [false, `none of ${check.path}`]
    const hit = re.test(readFileSync(f, 'utf8'))
    return [hit !== negate, `${hit ? 'matched' : 'no match'} in ${f.slice(project.length + 1)}`]
  }
  const dir = first(project, check.path)
  if (!dir) return [false, `none of ${check.path}`]
  const hits = files(dir).filter((f) => re.test(readFileSync(f, 'utf8'))).map((f) => f.slice(project.length + 1))
  return [hits.length > 0 !== negate, hits.length ? hits.slice(0, 5).join(', ') : 'no file matched']
}

cases.forEach((c, i) => {
  const dir = join(W, `eval-${i + 1}-${c.id}`, 'with_skill')
  const project = join(dir, 'project')
  if (!existsSync(project)) return console.log(`skip ${c.id}: no ${project}`)
  const results = (c.checks ?? []).map((check) => {
    const [passed, evidence] = run(project, check)
    return { text: check.text, passed, evidence }
  })
  writeFileSync(join(dir, 'grading.json'), JSON.stringify({ expectations: results, summary: { passed: results.filter((r) => r.passed).length, total: results.length } }, null, 2))
  console.log(`\n${c.id}`)
  for (const r of results) console.log(`  ${r.passed ? 'PASS' : 'FAIL'} ${r.text} — ${r.evidence}`)
})
