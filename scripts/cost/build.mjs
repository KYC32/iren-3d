// Build into a fresh directory outside the checkout with the pinned PART 02 probe,
// scripts/quality/probe.js and scripts/cost/probe.js. No change to vite.config, dist
// or app sources. Diagnostic-only edits in the bundle:
// - every useFrame imported from @react-three/fiber is wrapped with a source-file label;
// - AoLayer skips its AO passes while window.__cost.off.ao is true (default false);
// - optional COST_PATCH='[{"file":"scene/x.js","find":"...","replace":"..."}]' swaps one
//   exact string per file to build a candidate value of a constant. Each find must occur once.
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, realpathSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { build } from 'vite'
import { labelUseFrame } from './label.mjs'

const [, , part02, output] = process.argv
if (!part02 || !output) throw Error('Pass the PART 02 probe.js path and a new output directory')
const readiness = readFileSync(part02, 'utf8')
if (createHash('sha256').update(readiness).digest('hex') !==
  '95e57795a124ca5d8ae888e65c2dd2edadb9959d2d49293a6de100967a4dc464') throw Error('Expected probe.js from 1b57750')
const outDir = resolve(output)
if ((realpathSync(dirname(outDir)) + sep).startsWith(realpathSync('.') + sep)) throw Error('Use a separate scratch directory')
mkdirSync(outDir)

const anchor = 'state.gl.setClearColor(background)'
// Same names as scripts/quality/build.mjs: the PART 02 probe decides main and detail from them.
const named = (find, name) => [find, find.replace(' ', ` name="${name}" `)]
const names = {
  'buildings/CampusLandscape.jsx': named('<mesh geometry={geometry} receiveShadow userData=', 'probe-ground'),
  'buildings/Block.jsx': named('<group ref={growRef}>', 'probe-block'),
  'buildings/HorizonHall.jsx': named('<group position={[0, PLINTH, 0]}', 'probe-hall'),
  'HqView.jsx': named('<group position={[0, BASE, 0]}>', 'probe-tower'),
}
const aoAnchor = '    if (!AO_DURING_INTERACTION && signal.active) return\n    // 2)'
const aoPatch = '    if ((!AO_DURING_INTERACTION && signal.active) || window.__cost?.off.ao) return\n    // 2)'
// Expose the AO pass so the probe can switch its quality level at runtime (paired ablation).
const aoQualityAnchor = '    aoPass.setQualityMode(AO_QUALITY)\n'
const aoQualityPatch = '    aoPass.setQualityMode(AO_QUALITY)\n    if (window.__cost) window.__cost.aoPass = aoPass\n'
const patches = JSON.parse(process.env.COST_PATCH || '[]')
const pending = new Set(['main', 'Scene.jsx', 'AoLayer.jsx', ...Object.keys(names), ...patches.map(p => 'patch:' + p.file)])
const labelled = []
await build({
  build: { outDir, emptyOutDir: false },
  plugins: [{
    name: 'cost-probe', enforce: 'pre',
    resolveId(id) { if (id === 'virtual:readiness') return '\0readiness.js' },
    load(id) { if (id === '\0readiness.js') return readiness },
    transform(code, id) {
      if (id.endsWith('/src/main.jsx')) {
        pending.delete('main')
        return "import 'virtual:readiness'\nimport '/scripts/quality/probe.js'\nimport '/scripts/cost/probe.js'\n" + code
      }
      const src = id.split('/src/')[1]
      if (!src || !/\.(jsx?|tsx?)$/.test(src)) return
      let out = code
      if (src === 'scene/Scene.jsx') {
        if (out.split(anchor).length !== 2) throw Error('Review cost probe anchor in Scene.jsx')
        pending.delete('Scene.jsx')
        out = out.replace(anchor, () => 'window.__iren.attach(state); window.__quality.attach(state); window.__cost.attach(state); ' + anchor)
      }
      if (src === 'scene/AoLayer.jsx') {
        if (out.split(aoAnchor).length !== 2) throw Error('Review AO switch anchor in AoLayer.jsx')
        pending.delete('AoLayer.jsx')
        out = out.replace(aoAnchor, () => aoPatch)
        if (out.split(aoQualityAnchor).length !== 2) throw Error('Review AO quality anchor in AoLayer.jsx')
        out = out.replace(aoQualityAnchor, () => aoQualityPatch)
      }
      const path = src.replace(/^scene\//, '')
      if (Object.hasOwn(names, path)) {
        const [find, replacement] = names[path]
        if (out.split(find).length !== 2) throw Error('Review probe name anchor in ' + path)
        pending.delete(path)
        out = out.replace(find, () => replacement)
      }
      for (const p of patches.filter(p => p.file === src)) {
        if (out.split(p.find).length !== 2) throw Error('Review COST_PATCH anchor in ' + src)
        pending.delete('patch:' + src)
        out = out.replace(p.find, () => p.replace)
      }
      const withLabel = labelUseFrame(out, src)
      if (withLabel) { labelled.push(src); out = withLabel }
      return out === code ? undefined : out
    },
    buildEnd(error) {
      if (!error && pending.size) throw Error('Missing cost probe anchors: ' + [...pending])
      if (!error) console.log(`cost probe: ${labelled.length} useFrame files labelled, ${patches.length} patches`)
    },
  }],
})
