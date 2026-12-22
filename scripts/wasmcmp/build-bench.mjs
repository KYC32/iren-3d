// Build the PART 12 bench page into a new directory outside the checkout.
// usage: node scripts/wasmcmp/build-bench.mjs <new output dir>
// The page uses the repository public/ folder (data and models) and the app sources as they are.
import { mkdirSync, realpathSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { fastHqSource } from './hqFast.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const hqFastPlugin = () => ({
  name: 'hq-fast',
  resolveId(id) { if (id === 'virtual:hq-fast') return '\0hq-fast.js' },
  load(id) { if (id === '\0hq-fast.js') return fastHqSource(undefined, p => p) },
})
const repo = resolve(here, '../..')
const outDir = resolve(process.argv[2] ?? '')
if (!process.argv[2]) throw Error('Pass a new output directory')
if ((realpathSync(dirname(outDir)) + sep).startsWith(realpathSync(repo) + sep)) throw Error('Use a directory outside the checkout')
mkdirSync(outDir)

await build({
  configFile: false,
  root: resolve(here, 'bench'),
  publicDir: resolve(repo, 'public'),
  base: '/',
  build: { outDir, emptyOutDir: false, manifest: true, rollupOptions: { input: resolve(here, 'bench/index.html') } },
  worker: { format: 'es', plugins: () => [hqFastPlugin()] },
  plugins: [hqFastPlugin()],
})
