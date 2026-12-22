// Run after npm run build in a disposable checkout. Never imported by vite.config.
import { build } from 'vite'

const functions = {
  'mergeStatic.js': ['mergeParts', 'mergeObjects'],
  'layoutCampus.js': ['layoutCampus'],
  'campusLandscape.js': ['landscapePlants', 'contourSegments'],
  'childress/electric.js': ['tower', 'substation'],
  'childress/grounds.js': ['perimeter', 'roads', 'parking'],
  'childress/halls.js': ['hallShell', 'miningSheds'],
  'childress/construction.js': ['works'],
  'childress/horizon.js': ['horizonParts'],
  'childress/cattle.js': ['longhorn'],
  'childress/plants.js': ['sage', 'grass'],
  'buildings/horizonModel.js': ['prepare', 'cloneParts', 'makeRacks'],
  // PART 11: the HQ city layout runs once per HQ visit
  'hqCity.js': ['hqCityLayout'],
}
const edits = {
  'Scene.jsx': [['state.gl.setClearColor(background)', 'window.__modelAudit.attach(state); state.gl.setClearColor(background)']],
  'childress/mesh.js': [['  finish() {', '  finish() { return window.__modelAudit.kit(window.__modelAudit.time("kitFinish", () => this.finishAudit())) }\n  finishAudit() {']],
  'childress/Model.jsx': [
    ['<instancedMesh name={name}', '<instancedMesh userData={{auditPlant:true}} name={name}'],
    ["<instancedMesh name={name+'-distant'}", "<instancedMesh userData={{auditPlant:true}} name={name+'-distant'}"],
  ],
  'buildings/Block.jsx': [['<group position={[x, 0, z]} {...handlers}>', '<group name="audit-block" position={[x, 0, z]} {...handlers}>']],
  'buildings/CampusLandscape.jsx': [
    ['const geometry = useMemo(() => {\n    // 실측', 'const geometry = useMemo(() => window.__modelAudit.time("terrain", () => {\n    // 실측'],
    ['}\n    return geo\n  }, [side, profile])', '}\n    return geo\n  }), [side, profile])'],
  ],
  'buildings/HorizonHall.jsx': [['<group position={[0, PLINTH, 0]}', '<group name="audit-hall" position={[0, PLINTH, 0]}']],
  'buildings/packedGlb.js': [
    ['const buf = await unpack(await r.arrayBuffer())', ''],
    ["return loader.parseAsync(buf, '')", 'return window.__modelAudit.read(url, r, unpack, loader)'],
  ],
  'buildings/CampusProps.jsx': [
    ['const Lot = assets?.ParkingLot', 'if (window.__modelAudit.fallback) assets = null\n  const Lot = assets?.ParkingLot'],
    ['    return geo\n', '    for (const g of Object.values(geo)) window.__modelAudit.equipment.add(g)\n    return geo\n'],
  ],
}
const required = new Set(['main', 'three', ...Object.keys(functions), ...Object.keys(edits)])
const replace = (source, anchor, value) => {
  if (source.split(anchor).length !== 2) throw Error('Check audit anchor ' + anchor)
  return source.replace(anchor, value)
}

await build({
  build: { outDir: 'audit', emptyOutDir: false },
  plugins: [{
    name: 'model-audit', enforce: 'pre',
    transform(source, id) {
      if (id.endsWith('/three/build/three.core.js')) {
        required.delete('three')
        for (const name of ['BufferGeometry', 'Texture', 'Material']) {
          const anchor = 'this.is' + name + ' = true;'
          source = replace(source, anchor, anchor + ' if (window.__modelAudit) window.__modelAudit.created.' + name + '++')
        }
        return source
      }
      if (id.endsWith('/src/main.jsx')) {
        required.delete('main')
        return "import '/scripts/model-audit/probe.js'\n" + source
      }
      const path = id.split('/src/scene/')[1]
      if (!path) return
      required.delete(path)
      for (const [anchor, value] of edits[path] ?? []) source = replace(source, anchor, value)
      const timers = [...(functions[path] ?? [])]
      if (path === 'childress/plants.js' || path === 'childress/texasPlants.js') {
        if (source.includes('function mesquite(')) timers.push('mesquite', 'pear')
      }
      for (const name of timers) {
        const anchor = 'function ' + name + '('
        source = replace(source, anchor, 'function ' + name + '(...args) { return window.__modelAudit.time("' +
          name + '", () => audit_' + name + '(...args)) }\nfunction audit_' + name + '(')
      }
      if (source.includes('function WindTurbine(')) {
        source = replace(source, '<group position={position} scale={scale}>', '<group name="audit-wind" position={position} scale={scale}>')
        source += '\nperformance.mark("wind:ready")'
      }
      source = source.replace(/(function (SiteView|Campus)\([^\n]*?\) \{)/g, '$1 performance.mark("render:$2");')
      return source
    },
    buildEnd(error) {
      if (!error && required.size) throw Error('Missing audit modules ' + [...required])
    },
  }],
})
