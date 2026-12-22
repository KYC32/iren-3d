// Build into a fresh directory outside the checkout with the pinned PART 02 probe
// and scripts/quality/probe.js. No change to vite.config, dist or app sources.
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, realpathSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { build } from 'vite'

const [, , part02, output] = process.argv
if (!part02 || !output) throw Error('Pass the PART 02 probe.js path and a new output directory')
const readiness = readFileSync(part02, 'utf8')
if (createHash('sha256').update(readiness).digest('hex') !==
  '95e57795a124ca5d8ae888e65c2dd2edadb9959d2d49293a6de100967a4dc464') throw Error('Expected probe.js from 1b57750')
const outDir = resolve(output)
if ((realpathSync(dirname(outDir)) + sep).startsWith(realpathSync('.') + sep)) throw Error('Use a separate scratch directory')
mkdirSync(outDir)

const anchor = 'state.gl.setClearColor(background)'
// The PART 02 probe decides main and detail from these mesh names (1b57750 scripts/perf/build.mjs).
// Names only; rendering does not change.
const named = (find, name) => [find, find.replace(' ', ` name="${name}" `)]
const names = {
  'buildings/CampusLandscape.jsx': named('<mesh geometry={geometry} receiveShadow userData=', 'probe-ground'),
  'buildings/Block.jsx': named('<group ref={growRef}>', 'probe-block'),
  'buildings/HorizonHall.jsx': named('<group position={[0, PLINTH, 0]}', 'probe-hall'),
  'HqView.jsx': named('<group position={[0, BASE, 0]}>', 'probe-tower'),
}
const pending = new Set(['main', 'Scene.jsx', ...Object.keys(names)])
await build({
  build: { outDir, emptyOutDir: false },
  plugins: [{
    name: 'quality-probe', enforce: 'pre',
    resolveId(id) { if (id === 'virtual:readiness') return '\0readiness.js' },
    load(id) { if (id === '\0readiness.js') return readiness },
    transform(code, id) {
      if (id.endsWith('/src/main.jsx')) {
        pending.delete('main')
        return "import 'virtual:readiness'\nimport '/scripts/quality/probe.js'\n" + code
      }
      if (id.endsWith('/src/scene/Scene.jsx')) {
        if (code.split(anchor).length !== 2) throw Error('Review quality probe anchor in Scene.jsx')
        pending.delete('Scene.jsx')
        return code.replace(anchor, () => 'window.__iren.attach(state); window.__quality.attach(state); ' + anchor)
      }
      const path = id.split('/src/scene/')[1]
      if (Object.hasOwn(names, path)) {
        const [find, replacement] = names[path]
        if (code.split(find).length !== 2) throw Error('Review quality probe name anchor in ' + path)
        pending.delete(path)
        return code.replace(find, () => replacement)
      }
    },
    buildEnd(error) {
      if (!error && pending.size) throw Error('Missing quality probe anchors: ' + [...pending])
    },
  }],
})
