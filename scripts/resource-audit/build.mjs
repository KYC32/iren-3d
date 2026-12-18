// Build into a fresh directory outside the checkout. No change to vite.config or dist.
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

// Count exactly where the pinned Three renderer changes info.memory. Texture
// clones share a handle, so track wrapper registrations in a separate group.
const calls = [
  ['info.memory.geometries ++;', 'add(info,"geometry",geometry,object)'],
  ['info.memory.geometries --;', 'remove(info,"geometry",geometry)'],
  ['usedTimes: 0\n\t\t\t\t};\n\n\t\t\t\tinfo.memory.textures ++;', 'texture(info,webglTextures[textureCacheKey].texture,texture)'],
  ['textureProperties.__version = texture.version;\n\t\t\tinfo.memory.textures ++;', 'texture(info,textureProperties.__webglTexture,texture,renderTarget)'],
  ['attachmentProperties.__webglTexture = _gl.createTexture();\n\n\t\t\t\t\t\tinfo.memory.textures ++;', 'texture(info,attachmentProperties.__webglTexture,textures[i],renderTarget)'],
  ['_gl.deleteTexture( attachmentProperties.__webglTexture );', 'remove(info,"texture",attachmentProperties.__webglTexture)'],
  ['_gl.deleteTexture( textureProperties.__webglTexture );', 'remove(info,"texture",textureProperties.__webglTexture)'],
  ['texture.addEventListener( \'dispose\', onTextureDispose );', 'add(info,"wrapper",texture)'],
  ['texture.removeEventListener( \'dispose\', onTextureDispose );', 'remove(info,"wrapper",texture)'],
  ['materialProperties.programs = programs;', 'add(info,"material",material,object)'],
  ['deallocateMaterial( material );', 'remove(info,"material",material)'],
  ['instancedMesh.removeEventListener( \'dispose\', onInstancedMeshDispose );', 'remove(info,"instance",instancedMesh)'],
  ['object.addEventListener( \'dispose\', onInstancedMeshDispose );', 'add(info,"instance",object,object)'],
]
const tag = (key, owner) => [key, 'window.__lifetime.tag(' + key + ',"' + owner + '")']
const named = (anchor, name) => [anchor, anchor.replace(' ', ' name="probe-' + name + '" ')]
const edits = {
  'Scene.jsx': [['state.gl.setClearColor(background)', 'window.__iren.attach(state); window.__lifetime.attach(state); state.gl.setClearColor(background)']],
  'SiteView.jsx': [['if (live) notify()', 'window.__lifetime.resolved("campus",live); if (live) notify()']],
  'buildings/CampusProps.jsx': [['(g) => live && setGeo(g)', '(g) => { window.__lifetime.resolved("props",live); return live && setGeo(g) }']],
  'buildings/horizonModel.js': [['(gltf) => prepare(gltf.scene)', '(gltf) => { window.__lifetime.resolved("horizon",null); return prepare(gltf.scene) }']],
  'buildings/CampusLandscape.jsx': [named('<mesh geometry={geometry} receiveShadow userData=', 'ground'),
    tag('new DataTexture(data,n,n)', 'terrain.grain')],
  'buildings/Block.jsx': [named('<group ref={growRef}>', 'block')],
  'buildings/HorizonHall.jsx': [named('<group position={[0, PLINTH, 0]}', 'hall')],
  'HqView.jsx': [['if (alive) setState(', 'window.__lifetime.resolved("hq",alive); if (alive) setState('],
    named('<group position={[0, BASE, 0]}>', 'tower'),
    ...['geos.band', 'geos.lo', 'geos.hi', 'extra.door.granite'].map(key => named('<mesh geometry={' + key + '}', 'hq-extra'))],
  'HqCity.jsx': [named('<mesh geometry={n.geo}', 'neighbor'),
    ...['asphalt', 'paving', 'parks', 'rails', 'marks'].map(key => named('<mesh geometry={ground.' + key + '}', 'street')),
    ['const t = new CanvasTexture(c);', 'const t = window.__lifetime.tag(new CanvasTexture(c),"hq.label");'],
    ['glowTex = new CanvasTexture(c)', 'glowTex = window.__lifetime.tag(new CanvasTexture(c),"hq.glow")']],
  'HqTicker.jsx': [tag('new CanvasTexture(c)', 'hq.ticker'), named('<mesh geometry={geo}', 'ticker')],
  'facade.js': [tag('tex.clone()', 'hq.facade')],
  'nightLights.js': [tag('new CanvasTexture(c)', 'campus.glow')],
  'AoLayer.jsx': [['return { aoPass, aoTarget, multiply, depthOnly }',
    'window.__lifetime.ao(aoPass, aoTarget, multiply, depthOnly); return { aoPass, aoTarget, multiply, depthOnly }']],
}
const pending = new Set(['renderer', 'main', ...Object.keys(edits)])
function edit(code, path, rules) {
  pending.delete(path)
  for (const [anchor, replacement] of rules) {
    if (code.split(anchor).length !== 2) throw Error('Review resource probe anchor: ' + path + ' ' + anchor)
    code = code.replace(anchor, () => replacement)
  }
  return code
}
await build({
  build: { outDir, emptyOutDir: false },
  plugins: [{
    name: 'resource-audit', enforce: 'pre',
    resolveId(id) { if (id === 'virtual:readiness') return '\0readiness.js' },
    load(id) { if (id === '\0readiness.js') return readiness },
    transform(code, id) {
      if (id.endsWith('/src/main.jsx')) {
        pending.delete('main')
        return "import 'virtual:readiness'\nimport '/scripts/resource-audit/probe.js'\n" + code
      }
      if (id.endsWith('/three/build/three.module.js')) {
        return edit(code, 'renderer', calls.map(([anchor, call]) =>
          [anchor, anchor + ' window.__lifetime.' + call + ';']))
      }
      const path = id.split('/src/scene/')[1]
      if (Object.hasOwn(edits, path)) return edit(code, path, edits[path])
    },
    buildEnd(error) {
      if (!error && pending.size) throw Error('Missing resource probe anchors: ' + [...pending])
    },
  }],
})
