// Deliberately absent from vite.config.js and npm run build. Fail on stale anchors.
import { build } from 'vite'

const functions = {
  'scene/mergeStatic.js': ['mergeParts', 'mergeObjects'],
  'scene/layoutCampus.js': ['layoutCampus'],
  'scene/hqCity.js': ['hqCityLayout'],
  'scene/campusLandscape.js': ['landscapePlants', 'contourSegments'],
  'scene/childress/horizon.js': ['horizonParts'],
  'scene/childress/grounds.js': ['perimeter', 'roads'],
  'scene/buildings/horizonModel.js': ['prepare'],
  'scene/buildings/CampusLandscape.jsx': ['groundGrain'],
  'scene/facade.js': ['facadeTextures'],
  'scene/nightLights.js': ['glow'],
  'scene/HqTicker.jsx': ['tickerTexture'],
  'scene/HqCity.jsx': ['glowTexture'],
  'data/view.js': ['viewInfra'],
  'data/timeline.js': ['totalsAt'],
  'data/revenue.js': ['schedule', 'quarterEstimate'],
}
const edits = {
  'scene/Scene.jsx': [['state.gl.setClearColor(background)', 'window.__iren.attach(state)\n        state.gl.setClearColor(background)']],
  'scene/buildings/CampusLandscape.jsx': [
    ['const geometry = useMemo(() => {\n    // 실측', 'const geometry = useMemo(() => window.__iren.time("terrain", () => {\n    // 실측'],
    ['}\n    return geo\n  }, [side, profile])', '}\n    return geo\n  }), [side, profile])'],
    ['<mesh geometry={geometry} receiveShadow userData=', '<mesh name="probe-ground" geometry={geometry} receiveShadow userData='],
  ],
  'scene/buildings/Block.jsx': [['<group ref={growRef}>', '<group name="probe-block" ref={growRef}>']],
  'scene/buildings/HorizonHall.jsx': [['<group position={[0, PLINTH, 0]}', '<group name="probe-hall" position={[0, PLINTH, 0]}']],
  'scene/HqView.jsx': [['<group position={[0, BASE, 0]}>', '<group name="probe-tower" position={[0, BASE, 0]}>']],
  'scene/childress/mesh.js': [['  finish() {', '  finish() { return window.__iren.time("kitFinish", () => this.buildGeometry()) }\n  buildGeometry() {']],
}
const required = new Set(['main.jsx', ...Object.keys(functions), ...Object.keys(edits)])
await build({
  build: { outDir: 'node_modules/.iren-diagnostic' },
  plugins: [{
    name: 'diagnostic-only', enforce: 'pre',
    transform(source, id) {
      const path = id.split('/src/').at(-1)
      if (!required.has(path)) return
      required.delete(path)
      if (path === 'main.jsx') return "import '/scripts/perf/probe.js'\n" + source
      for (const [anchor, replacement] of edits[path] ?? []) {
        if (source.split(anchor).length !== 2) throw Error('Check probe anchor in ' + path + ' ' + anchor)
        source = source.replace(anchor, replacement)
      }
      for (const name of functions[path] ?? []) {
        const anchor = 'function ' + name + '('
        if (source.split(anchor).length !== 2) throw Error('Check timer in ' + path + ' ' + name)
        source = source.replace(anchor,
          `function ${name}(...args) { return window.__iren.time('${name}', () => timed_${name}(...args)) }
function timed_${name}(`)
      }
      return source
    },
    buildEnd(error) {
      if (!error && required.size) throw Error('Missing probe modules: ' + [...required])
    },
  }],
})
