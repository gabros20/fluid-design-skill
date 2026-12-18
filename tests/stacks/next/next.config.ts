// The Next.js stack fixture: wired as references/stack-next.md says. src/styles/fluid/ is generated
// by tests/stacks/next.test.mjs (`fluid generate`) before each build. A static export, so the test
// serves out/ as files.
import type { NextConfig } from 'next'
import { fileURLToPath } from 'node:url'

// The fixture lives inside the skill repository, which has its own lockfile: pin the root to it.
const config: NextConfig = { output: 'export', turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) } }
export default config
