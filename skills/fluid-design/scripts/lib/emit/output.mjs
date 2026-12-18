// output.mjs — everything `fluid generate` writes into output.dir, as { relativePath: content }.
//
//   fluid.css            always: the tokens, the fallbacks, the height arm, .fluid-page
//   fluid.js, fluid.d.ts always: frame numbers, px(), k()
//   _index.scss          styling scss: `@use '<path>/fluid'` loads it (a directory's index)
//   tailwind.css         styling tailwind
//   zoom.js, zoom.d.ts   zoom on: the runtime, with its inline text and CSP hash
//   zoom.classic.js      zoom on, framework html: the same as a classic script
//   FluidHead.astro      zoom on, framework astro
//   FluidHead.tsx        zoom on, framework next
//   README.md            how this project uses it

import { createHash } from 'node:crypto'
import { fluidCss, stamp, cssName } from './css.mjs'
import { scss, tailwind, fluidJs, fluidDts, themeName, desktopQuery } from './stacks.mjs'
import { RUNTIME } from './runtime-assets.mjs'

export const GENERATED_MARK = 'GENERATED from fluid.config.json'

/** The zoom script as one string literal, fixed at generate time: a CSP hash has to match the
 * exact bytes, and no bundler or minifier rewrites a string. Whole-line comments are dropped. */
export function zoomInline(src = RUNTIME['fluid-zoom.js']) {
  const fn = src.slice(src.indexOf('export function installFluidZoom'), src.indexOf('\n/** The same function as an inline')).replace(/^export /, '').trimEnd()
  const inline = `(${fn.replace(/^[ \t]*\/\/.*\n/gm, '')})();`
  return { inline, sha256: `sha256-${createHash('sha256').update(inline, 'utf8').digest('base64')}` }
}

function zoomFiles(c, tokens) {
  const src = RUNTIME['fluid-zoom.js']
  const { inline, sha256 } = zoomInline(src)
  const head = `// ${stamp(c, tokens)}\n\n`
  const files = {
    'zoom.js': head + src
      .replace(/^export const FLUID_ZOOM_INLINE = .*\/\/ @fluid-inline$/m, () => `export const FLUID_ZOOM_INLINE = ${JSON.stringify(inline)}`)
      .replace(/^export const FLUID_ZOOM_SHA256 = .*\/\/ @fluid-inline-sha256$/m, () => `export const FLUID_ZOOM_SHA256 = '${sha256}'`),
    'zoom.d.ts': head + RUNTIME['fluid-zoom.d.ts'],
  }
  const fw = c.output.framework
  if (fw === 'html') {
    files['zoom.classic.js'] = `// ${stamp(c, tokens)}
// Browser-zoom compensation as a classic script. Load it first in <head>, before the stylesheet:
//   <script src="/fluid/zoom.classic.js"></script>
// Not type="module": a module runs after first paint, so a page opened zoomed would jump.
// Or paste the last line into an inline <script>; under a hash-based CSP allow
//   script-src '${sha256}'

${inline}
`
  }
  if (fw === 'astro') {
    files['FluidHead.astro'] = `---
// ${stamp(c, tokens)}
// Browser-zoom compensation (references/accessibility.md). Render it first in <head> in your
// layout: <FluidHead />. It is an is:inline script, so it runs before first paint; with
// security.csp on, its hash is added to the page's policy here.
import { FLUID_ZOOM_INLINE, FLUID_ZOOM_SHA256 } from './zoom.js'
Astro.csp?.insertScriptHash(FLUID_ZOOM_SHA256)
---
<script is:inline set:html={FLUID_ZOOM_INLINE}></script>
`
  }
  if (fw === 'next') {
    files['FluidHead.tsx'] = `// ${stamp(c, tokens)}
// Browser-zoom compensation (references/accessibility.md). Render it first in <head> in
// app/layout.tsx: <head><FluidHead nonce={nonce} /></head>. A server component: no 'use client'.
// Under a hash-based CSP, allow FLUID_ZOOM_SHA256 (./zoom.js) in script-src instead of a nonce.
import { FLUID_ZOOM_INLINE } from './zoom.js'

export function FluidHead({ nonce }: { nonce?: string }) {
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: FLUID_ZOOM_INLINE }} />
}
`
  }
  return files
}

const IMPORTS = {
  html: (dir) => `<link rel="stylesheet" href="/${dir}/fluid.css">   <!-- in <head>, before your own CSS -->`,
  astro: () => `---\nimport '../styles/fluid/fluid.css'   // in the layout every page uses (adjust the path)\n---`,
  next: () => `// app/layout.tsx\nimport './styles/fluid/fluid.css'   // adjust the path to output.dir`,
}

function readme(c, tokens) {
  const first = Object.keys(tokens)[0] ?? 'text-body'
  const styling = {
    css: `Read the tokens in any stylesheet: \`font-size: var(${cssName(c, first)});\`. Band media queries: \`@media ${desktopQuery(c)}\`.`,
    modules: `Custom properties are global, so a \`*.module.css\` reads them as is: \`.title { font-size: var(${cssName(c, first)}); }\`. Import \`fluid.css\` once, globally, never from a module.`,
    scss: `\`@use '<relative path to ${c.output.dir}>' as fluid;\` (the folder: Sass loads its \`_index.scss\`) then \`font-size: fluid.token(${first});\`, \`fluid.k(12)\`, \`@include fluid.desktop { … }\`. Import \`fluid.css\` itself once, globally.`,
    tailwind: `Import \`tailwind.css\` after \`@import "tailwindcss";\` (it imports \`fluid.css\`). Utilities: ${Object.entries(tokens).slice(0, 3).map(([n, t]) => `\`${themeName(n, t).startsWith('--text-') ? 'text-' + themeName(n, t).slice(7) : 'p-' + themeName(n, t).slice(10)}\``).join(', ')}; \`px-fluid-gutter\`, \`min-h-fluid-screen\`; variants \`fluid-phone:\`, \`fluid-desktop:\`.`,
  }[c.output.styling]
  return `<!-- ${stamp(c, tokens)} -->

# fluid-design output

Mode **${c.mode}**: ${{ frame: `every size is proportional to the ${c.frame.width}×${c.frame.height} desktop frame and exact at its width, held ${c.growUntil === 'none' ? 'never' : `above ${c.growUntil === 'frame' ? c.frame.width : c.growUntil}px`}; the ${c.phone.width} phone design scales between ${c.phoneScale.min}× and ${c.phoneScale.max}×.`, range: `every size runs linearly from its phone value at ${c.phone.width}px to its desktop value at ${c.frame.width}px, clamped at both ends.`, static: 'every size is its drawn value in rem, switching at the band widths.' }[c.mode]}

## Use it

1. Import \`fluid.css\` once, globally:

\`\`\`
${IMPORTS[c.output.framework](c.output.dir)}
\`\`\`

2. ${styling}
3. A section that must stay one screen (a hero, a pinned scene's stage): \`data-fluid-fit\` on it, \`min-height: var(--fluid-screen)\`.${c.zoom ? `\n4. Zoom: render the head script first in \`<head>\` (${{ html: 'zoom.classic.js', astro: 'FluidHead.astro', next: 'FluidHead.tsx' }[c.output.framework]}).` : ''}

## Tokens

| Token | Role | Desktop | Phone${c.tablet ? ' | Tablet' : ''} |
|---|---|---|---${c.tablet ? '|---' : ''}|
${Object.entries(tokens).map(([n, t]) => `| \`${cssName(c, n)}\` | ${t.role} | ${t.desktop} | ${t.phone}${c.tablet ? ` | ${t.tablet ?? t.phone}` : ''} |`).join('\n')}
| \`--fluid-gutter\` | space | ${c.page.gutter.desktop} | ${c.page.gutter.phone}${c.tablet ? ` | ${c.page.gutter.phone}` : ''} |

Also: \`--fluid-k\` (one drawn px), \`--fluid-screen\` (the frame's height at the current scale; one
screen inside \`[data-fluid-fit]\`), \`--fluid-page-max\`, and \`.fluid-page\`.

Every file here is generated: change \`fluid.config.json\` and run \`fluid generate\`.
`
}

/** Every file for this config, keyed by its path inside output.dir. */
export function buildOutput(c, tokens) {
  const files = {
    'fluid.css': fluidCss(c, tokens),
    'fluid.js': fluidJs(c, tokens),
    'fluid.d.ts': fluidDts(c, tokens),
  }
  if (c.output.styling === 'scss') files['_index.scss'] = scss(c, tokens)
  if (c.output.styling === 'tailwind') files['tailwind.css'] = tailwind(c, tokens)
  if (c.zoom) Object.assign(files, zoomFiles(c, tokens))
  files['README.md'] = readme(c, tokens)
  return files
}

/** Every file name buildOutput can ever write: what `fluid generate` may delete when a setting
 * stops producing one (a styling change, zoom turned off). */
export const ALL_OUTPUT_FILES = ['fluid.css', 'fluid.js', 'fluid.d.ts', '_index.scss', 'tailwind.css', 'zoom.js', 'zoom.d.ts', 'zoom.classic.js', 'FluidHead.astro', 'FluidHead.tsx', 'README.md']
