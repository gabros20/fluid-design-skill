// init.mjs — fluid init: detect the stack, ask for the frame (on a terminal), write
// fluid.config.json, generate, and print the one import to add.
//
//   fluid init [--mode frame|range|static] [--frame 1680x1050] [--phone 390] [--tablet 834@600]
//              [--desktop-from 1024] [--root 16] [--grow-until frame|none|<px>]
//              [--styling css|scss|modules|tailwind] [--framework html|astro|next]
//              [--out dir] [--tokens a.tokens.json,b.tokens.json] [--zoom] [--no-fit] [--yes] [--force]
//
// Without --tokens, DTCG files that already hold fluid size tokens (tokens/, src/tokens/,
// design-tokens/: *.tokens.json with $extensions.fluid) become the source.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { createInterface } from 'node:readline'
import { CONFIG_VERSION, FRAMEWORKS, MODES, SCHEMA_URL, STARTER_TOKENS, STYLINGS, normaliseConfig } from '../../lib/spec.mjs'
import { loadProject, readDtcg, readJson } from '../../lib/project.mjs'
import { buildOutput } from '../../lib/emit/output.mjs'
import { writeOutput } from '../files.mjs'
import { parseWxH, posInt, oneOf } from '../args.mjs'
import { c, fail, prettyJson } from '../ui.mjs'

const hasModules = (dir, depth = 0) => {
  if (depth > 3) return false
  let names = []
  try {
    names = readdirSync(dir, { withFileTypes: true })
  } catch {
    return false
  }
  return names.some((e) => (e.isFile() && /\.module\.css$/.test(e.name)) || (e.isDirectory() && !/^(node_modules|\.|dist|build|out)/.test(e.name) && hasModules(join(dir, e.name), depth + 1)))
}

/** What the project already is: framework, styling, where styles live. */
export function detect(root) {
  let pkg = {}
  try {
    pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  } catch {}
  const deps = { ...pkg.dependencies, ...pkg.devDependencies }
  const framework = deps.next ? 'next' : deps.astro ? 'astro' : 'html'
  const tw = String(deps.tailwindcss ?? '').replace(/^[^\d]*/, '')
  const tailwind4 = !!deps.tailwindcss && !/^[0-3](\.|$)/.test(tw)
  const styling = tailwind4 ? 'tailwind' : deps.sass || deps['sass-embedded'] ? 'scss' : hasModules(join(root, existsSync(join(root, 'src')) ? 'src' : '.')) ? 'modules' : 'css'
  const out = existsSync(join(root, 'src')) ? 'src/styles/fluid' : framework === 'html' ? 'fluid' : 'styles/fluid'
  return { framework, styling, out, tailwind3: !!deps.tailwindcss && !tailwind4, prettier: !!deps.prettier || existsSync(join(root, '.prettierrc')) || existsSync(join(root, '.prettierrc.json')) }
}

async function ask(questions) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answers = {}
  for (const [key, q, def] of questions) {
    const a = await new Promise((res) => rl.question(`${c.bold('?')} ${q} ${c.dim(`(${def})`)} `, res))
    answers[key] = a.trim() || String(def)
  }
  rl.close()
  return answers
}

/** DTCG files in the usual places that already hold fluid size tokens. */
export function detectSources(root) {
  const out = []
  for (const dir of ['tokens', 'src/tokens', 'design-tokens']) {
    let names = []
    try {
      names = readdirSync(join(root, dir)).filter((n) => n.endsWith('.tokens.json')).sort()
    } catch {
      continue
    }
    for (const n of names) {
      try {
        if (Object.keys(readDtcg(readJson(join(root, dir, n)), 16, n)).length) out.push(`${dir}/${n}`)
      } catch {
        // a file the reader rejects is reported by fluid check once it is a source, not guessed at here
      }
    }
  }
  return out
}

const parseGrow = (v) => (v === undefined ? undefined : v === 'frame' || v === 'none' ? v : posInt(v, 'grow-until'))

export async function cmdInit(flags) {
  const root = process.cwd()
  const configPath = join(root, 'fluid.config.json')
  if (existsSync(configPath) && !flags.force) fail(`fluid.config.json already exists. Run ${c.bold('fluid generate')}, or ${c.bold('fluid init --force')} to start over.`, 2)
  const det = detect(root)
  if (det.tailwind3) console.log(c.yellow('! Tailwind 3: the theme mapping needs Tailwind 4. Using the css styling; read the tokens with arbitrary values, e.g. text-[length:var(--text-body)].'))

  let frame = flags.frame ? parseWxH(flags.frame, 'a frame') : null
  let phone = flags.phone ? posInt(flags.phone, 'phone') : null
  let mode = oneOf(flags.mode, MODES, 'mode')
  if (process.stdin.isTTY && !flags.yes && (!frame || !phone || !mode)) {
    console.log(c.dim('Read the frames off the design file (Figma: the frame\'s W and H). Enter keeps the default.'))
    const a = await ask([
      ...(!frame ? [['frame', 'Desktop frame, W×H:', '1680x1050']] : []),
      ...(!phone ? [['phone', 'Phone frame width:', 390]] : []),
      ...(!mode ? [['mode', `Mode (${MODES.join(', ')}):`, 'frame']] : []),
    ])
    if (a.frame) frame = parseWxH(a.frame, 'a frame')
    if (a.phone) phone = posInt(a.phone, 'phone')
    if (a.mode) mode = oneOf(a.mode, MODES, 'mode')
  }
  frame ??= [1680, 1050]
  phone ??= 390
  mode ??= 'frame'

  let tablet
  if (flags.tablet) {
    const m = /^(\d+)@(\d+)$/.exec(String(flags.tablet))
    if (!m) fail('--tablet wants WIDTH@FROM: the tablet frame width and the window width its band starts at, e.g. 834@600', 2)
    tablet = { width: Number(m[1]), from: Number(m[2]) }
  }
  const styling = oneOf(flags.styling, STYLINGS, 'styling') ?? det.styling
  const framework = oneOf(flags.framework, FRAMEWORKS, 'framework') ?? det.framework
  const scale = frame[0] / 1680
  const sources = flags.tokens ? String(flags.tokens).split(',').map((f) => f.trim()).filter(Boolean) : detectSources(root)
  const tokens = sources.length ? {} : Object.fromEntries(Object.entries(STARTER_TOKENS).map(([n, t]) => [n, { ...t, desktop: Math.round(t.desktop * scale) }]))
  const raw = {
    $schema: SCHEMA_URL,
    version: CONFIG_VERSION,
    mode,
    frame: { width: frame[0], height: frame[1] },
    phone: { width: phone },
    ...(tablet ? { tablet } : {}),
    desktopFrom: flags['desktop-from'] ? posInt(flags['desktop-from'], 'desktop-from') : 1024,
    rootFontSize: flags.root ? posInt(flags.root, 'root') : 16,
    growUntil: parseGrow(flags['grow-until']) ?? 'frame',
    fit: flags.fit !== false,
    zoom: flags.zoom === true,
    ...(sources.length ? { source: sources } : {}),
    tokens,
    output: { dir: flags.out ? String(flags.out) : det.out, styling, framework, prefix: styling === 'tailwind' ? 'fluid-' : '' },
  }
  normaliseConfig(raw) // throws with every problem before anything is written
  writeFileSync(configPath, prettyJson(raw) + '\n')
  console.log(`${c.green('✓')} fluid.config.json: ${mode} mode, frame ${frame[0]}×${frame[1]}, phone ${phone}, ${styling} on ${framework}${sources.length ? `, sizes from ${sources.join(', ')}` : `, ${Object.keys(tokens).length} starter tokens (replace them with the design's sizes)`}`)

  const p = loadProject(configPath)
  for (const r of writeOutput(p, { force: !!flags.force })) console.log(`${c.green('✓')} wrote ${relative(root, join(p.outDir, r.rel)).split(sep).join('/')}`)
  if (det.prettier) {
    const f = join(root, '.prettierignore')
    const rel = relative(root, p.outDir).split(sep).join('/') // .prettierignore takes / on every OS
    const cur = existsSync(f) ? readFileSync(f, 'utf8') : ''
    if (!cur.split(/\r?\n/).includes(`${rel}/`)) {
      writeFileSync(f, `${cur}${cur && !cur.endsWith('\n') ? '\n' : ''}# generated by fluid-design (fluid generate)\n${rel}/\n`)
      console.log(`${c.green('✓')} .prettierignore: ${rel}/`)
    }
  }
  // A `fluid` script, so the team and CI run `npm run fluid -- check` without the skill installed.
  // Only added, never changed: an existing `fluid` script is the project's.
  const pkgPath = join(root, 'package.json')
  if (existsSync(pkgPath)) {
    const text = readFileSync(pkgPath, 'utf8')
    try {
      const pkg = JSON.parse(text)
      if (!pkg.scripts?.fluid) {
        pkg.scripts = { ...(pkg.scripts ?? {}), fluid: 'npx fluid-design-cli@3' }
        const indent = /^[ \t]+(?=")/m.exec(text)?.[0] ?? '  '
        writeFileSync(pkgPath, JSON.stringify(pkg, null, indent) + (text.endsWith('\n') ? '\n' : ''))
        console.log(`${c.green('✓')} package.json: "fluid" script (npm run fluid -- check)`)
      }
    } catch {
      // An unparsable package.json is left alone; detect() already read what it could.
    }
  }
  const readme = buildOutput(p.config, p.tokens)['README.md']
  const use = readme.slice(readme.indexOf('## Use it'), readme.indexOf('## Tokens')).trim()
  console.log(`\n${use}\n\nNext: ${c.bold('fluid add <name> <desktop>/<phone>')} for each size in the design, ${c.bold('fluid explain 1420x888')} to see them, ${c.bold('fluid check')} in CI.`)
}
