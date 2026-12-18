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
  'buildings/Ridges.jsx', 'buildings/HorizonHall.jsx', 'buildings/PhotoReferencedCampus.jsx',
  'buildings/CampusProps.jsx']

// Keep known entries even if a static import makes one disappear from the
// manifest. New SiteView imports must also stay out of unselected routes.
function campusEntries(manifest) {
  const entries = new Set(special.map(name => scene + name))
  for (const name of manifest[site]?.dynamicImports ?? []) {
    if (name.startsWith(scene) && name !== scene + 'childress/assets.js') entries.add(name)
  }
  return entries
}

export function checkCampusBuild(manifest, read, grids) {
  const common = collectChunks(manifest, critical)
  for (const name of campusEntries(manifest)) {
    const entry = manifest[name]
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

// Fixed cold routes, before opening menus or selecting a building.
export function checkFirstLoad(manifest, { key, rows }, campus) {
  const urls = rows.filter(row => row.kind === 'own').map(row => new URL(row.url).pathname)
  const count = path => urls.filter(url => url === path).length
  assert.equal(count('/data/infra-summary.json'), 1, key + ' → summary')
  assert(!urls.some(url => /^\/data\/infra(?:-(?:history|evidence|reference))?\.json$/.test(url)), key + ' → deferred data')
  for (const [module, required] of [
    [scene + 'Scene.jsx', campus || key === 'hq'],
    [site, campus], ['src/ui/CampusHud.jsx', campus],
    [scene + 'HqView.jsx', key === 'hq'], ['src/map/GeoMap.jsx', key === 'map'],
  ]) {
    assert(manifest[module]?.file, 'Missing entry: ' + module)
    assert.equal(count('/' + manifest[module].file), Number(required), key + ' → ' + module)
  }
}

export function checkCampusTrace(manifest, record, allowed) {
  const urls = record.rows.filter(row => row.kind === 'own').map(row => new URL(row.url).pathname)
  const entries = campusEntries(manifest)
  entries.add(scene + 'childress/assets.js')
  const files = Object.entries(manifest).filter(([name]) =>
    name.startsWith(scene + 'terrain/') || entries.has(name))
  for (const [name, { file }] of files) {
    const count = urls.filter(path => path === '/' + file).length
    assert.equal(count, Number(allowed.includes(name.slice(scene.length))), record.key + ' → ' + name)
  }
  assert.equal(urls.filter(path => path.endsWith('/horizon-hall.glb.gz')).length,
    Number(allowed.includes('buildings/HorizonHall.jsx')), record.key + ' → Horizon GLB')
}
