// Build the PART 13 scale bench page into a new directory outside the checkout.
// usage: node scripts/scale/build-bench.mjs <new output dir>
// The page has no data of its own: the runner copies one data/ folder per growth factor next to it.
import { mkdirSync, realpathSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const here = dirname(fileURLToPath(import.meta.url))
const repo = resolve(here, '../..')
const outDir = resolve(process.argv[2] ?? '')
if (!process.argv[2]) throw Error('Pass a new output directory')
if ((realpathSync(dirname(outDir)) + sep).startsWith(realpathSync(repo) + sep)) throw Error('Use a directory outside the checkout')
mkdirSync(outDir)

await build({
  configFile: false,
  root: resolve(here, 'bench'),
  publicDir: false,
  base: '/',
  build: { outDir, emptyOutDir: false, manifest: true, rollupOptions: { input: resolve(here, 'bench/index.html') } },
  worker: { format: 'es' },
})
