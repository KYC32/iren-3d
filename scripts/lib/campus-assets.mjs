import assert from 'node:assert/strict'
import { collectChunks } from './bundle-size.mjs'

// A URL listed under manifest.assets need not be fetched. Check both the
// actual output bytes and, when supplied, the own-origin network trace.
const scene = 'src/scene/'
const site = scene + 'SiteView.jsx'
const critical = ['index.html', scene + 'Scene.jsx', site, 'src/ui/CampusHud.jsx',
  'src/map/GeoMap.jsx', 'src/ui/MapSidebar.jsx', scene + 'HqView.jsx', scene + 'childress/assets.js']
const special = ['childress/Texas.jsx', 'childress/Field.jsx', 'childress/developed.js',
  'childress/Utility.jsx', 'buildings/WindTurbine.jsx', 'buildings/Kangaroos.jsx',
  'buildings/Ridges.jsx', 'buildings/HorizonHall.jsx', 'buildings/PhotoReferencedCampus.jsx']

export function checkCampusBuild(manifest, read, grids) {
  const common = collectChunks(manifest, critical)
  for (const name of special) {
    const entry = manifest[scene + name]
    assert(entry?.isDynamicEntry && !common.includes(entry.file), name + ' leaked into shared code')
  }
  const scripts = common.filter(path => path.endsWith('.js')).map(path => read(path).toString())
  for (const [id, bytes] of Object.entries(grids)) {
    const file = manifest[scene + 'terrain/' + id + '.json']?.file
    assert(file && file.endsWith('.json'), 'Missing grid: ' + id)
    assert(read(file).equals(bytes), 'Changed grid: ' + id)
    const signature = JSON.parse(bytes).dm.join(',')
    assert(!scripts.some(code => code.includes(signature)), 'Inlined grid: ' + id)
  }
}

export function checkCampusTrace(manifest, record, allowed) {
  const urls = record.rows.filter(row => row.kind === 'own').map(row => new URL(row.url).pathname)
  const files = Object.entries(manifest).filter(([name]) =>
    name.startsWith(scene + 'terrain/') || special.includes(name.slice(scene.length)) && name.startsWith(scene))
  for (const [name, { file }] of files) {
    const count = urls.filter(path => path === '/' + file).length
    assert.equal(count, Number(allowed.includes(name.slice(scene.length))), record.key + ' → ' + name)
  }
  assert.equal(urls.filter(path => path.endsWith('/horizon-hall.glb.gz')).length,
    Number(allowed.includes('buildings/HorizonHall.jsx')), record.key + ' → Horizon GLB')
}
