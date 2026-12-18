// #7 cold JSONL, fixed December snapshot. No browser or network access here.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkCampusTrace, checkFirstLoad } from './lib/campus-assets.mjs'
const read = path => readFileSync(path, 'utf8')
const manifest = JSON.parse(read('dist/.vite/manifest.json'))
const sites = JSON.parse(read('dist/data/infra.json')).sites.map(s => s.id)
const required = new Set([...sites, 'night', 'hq', 'map', 'portfolio', 'stock', 'news', 'study'])
const expected = key => {
  const id = key === 'night' ? 'childress' : key
  if (!sites.includes(id)) return []
  const files = ['childress/assets.js']
  if (['childress', 'sweetwater-1', 'kiowa', 'prince-george'].includes(id)) files.push('terrain/' + id + '.json')
  if (id !== 'redbank') files.push('childress/Utility.jsx')
  if (['childress', 'sweetwater-1', 'prince-george', 'mackenzie'].includes(id)) files.push('childress/developed.js', 'buildings/CampusProps.jsx')
  else files.push('childress/Field.jsx')
  if (['childress', 'sweetwater-1', 'sweetwater-2'].includes(id)) files.push('childress/Texas.jsx')
  if (id === 'childress') files.push('buildings/HorizonHall.jsx')
  if (id === 'sweetwater-1') files.push('buildings/WindTurbine.jsx')
  if (id === 'canal-flats') files.push('buildings/Ridges.jsx')
  if (['bundey', 'redbank'].includes(id)) files.push('buildings/Kangaroos.jsx')
  return files
}
for (const line of read(process.argv[2]).trim().split('\n')) {
  const record = JSON.parse(line)
  assert(record.ready != null && record.state.ok && !record.fail && !record.own.failed && !record.own.pending, record.key)
  checkFirstLoad(manifest, record, sites.includes(record.key) || record.key === 'night')
  checkCampusTrace(manifest, record, expected(record.key))
  required.delete(record.key)
}
assert.equal(required.size, 0, 'Missing routes: ' + [...required])
console.log('캠퍼스별 요청 검사 통과')
