#!/usr/bin/env node
// cli/index.mjs — the `fluid` command: routing, help, error handling. bin/fluid (node) and the
// compiled binary run this. Every command finds fluid.config.json by walking up from the current
// directory, or takes --config <file>.

import { resolve as resolvePath } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ConfigError, SKILL_VERSION } from '../lib/spec.mjs'
import { CliError, fail, IS_BINARY } from './ui.mjs'
import { parse } from './args.mjs'
import { cmdInit } from './commands/init.mjs'
import { cmdAdd } from './commands/add.mjs'
import { cmdGenerate, cmdWatch } from './commands/generate.mjs'
import { cmdAudit, cmdCheck } from './commands/audit.mjs'
import { cmdExplain } from './commands/explain.mjs'
import { cmdMigrate } from './commands/migrate.mjs'

export const HELP = `fluid ${SKILL_VERSION} — fluid-design: one set of size tokens from the design frame

  fluid init [--mode frame|range|static] [--frame 1680x1050] [--phone 390] [--tablet 834@600]
             [--desktop-from 1024] [--root 16] [--grow-until frame|none|1920]
             [--styling css|scss|modules|tailwind] [--framework html|astro|next]
             [--out dir] [--tokens a.tokens.json,…] [--zoom] [--no-fit] [--yes] [--force]
      write fluid.config.json and generate. Asks for the frame on a terminal; --yes takes the defaults.
      DTCG files in tokens/ that hold fluid size tokens become the source unless --tokens names others.
  fluid add <name> <desktop>[/<phone>[/<tablet>]] [--role display|copy|space] [--force]
      add a token as drawn, e.g. fluid add text-hero 120/48 --role display, and regenerate.
      With DTCG sources it is written there ($value + $extensions.fluid.phone), else in the config.
  fluid generate [--check] [--watch] [--dry] [--force]
      write output.dir from the config (--check: exit 1 if it is out of date)
  fluid check [--verbose]
      config, generated files and the audit's errors: exit 1 on a problem (CI)
  fluid explain <W>x<H> [--zoom 1.25] [--font 20] [--fit] [--json]
      every token in px at a window, as the browser computes it
  fluid audit [dir] [--json]
      the source rules: fallbacks, viewport units, sticky pins, v2 leftovers
  fluid verify <url> [--engines chromium,firefox,webkit] [--checks build,fidelity,fit,font,fallback,perf] [--json]
      real browsers against the model (needs Playwright in the project)
  fluid migrate [--write]
      convert a fluid-design 2 project; on a 3 project, rewrite min/max size tokens to $value + phone

  --config <file>   use this config instead of the nearest fluid.config.json`

const USAGE = {}
{
  let cur = null
  for (const line of HELP.split('\n').slice(2)) {
    const m = /^  fluid (\w+)/.exec(line)
    if (m) cur = USAGE[m[1]] = [line]
    else if (!line.trim() || line.startsWith('  --config')) cur = null
    else if (cur) cur.push(line)
  }
}

export async function main(argv = process.argv.slice(2)) {
  const [cmd, ...rest] = argv
  const { _, flags } = parse(rest)
  if (USAGE[cmd] && (flags.help || flags.h)) return void console.log(USAGE[cmd].join('\n'))
  switch (cmd) {
    case 'init':
      return cmdInit(flags)
    case 'add':
      return cmdAdd(flags, _)
    case 'generate':
      return flags.watch ? cmdWatch(flags) : cmdGenerate(flags)
    case 'check':
      return cmdCheck(flags)
    case 'explain':
      return cmdExplain(flags, _)
    case 'audit':
      return cmdAudit(flags, _)
    case 'verify': {
      const { cmdVerify } = await import('./commands/verify.mjs')
      return cmdVerify(flags, _)
    }
    case 'migrate':
      return cmdMigrate(flags)
    case undefined:
    case 'help':
    case '--help':
    case '-h':
      if (USAGE[_[0]]) return void console.log(USAGE[_[0]].join('\n'))
      return void console.log(HELP)
    case '--version':
    case '-v':
      return void console.log(SKILL_VERSION)
    default:
      fail(`unknown command "${cmd}"\n\n${HELP}`, 2)
  }
}

/** main() with the CLI's error handling: config errors are messages, not stacks. */
export function run(argv) {
  return main(argv).catch((err) => {
    if (err instanceof CliError || err instanceof ConfigError) {
      console.error(err.message)
      process.exitCode = err.code ?? 2
    } else {
      console.error(err.stack ?? String(err))
      process.exitCode = 2
    }
  })
}

const isMain = process.argv[1] && pathToFileURL(resolvePath(process.argv[1])).href === import.meta.url
if (isMain && !IS_BINARY) run()
