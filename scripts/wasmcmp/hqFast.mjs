// PART 12 (b): hqCityLayout with the cached geometry helpers of geomFast.mjs.
// The layout source is not copied: the module text of src/scene/hqCity.js is read and only its
// imports are pointed at absolute files, with geom2d.js replaced by geomFast.mjs.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const scene = resolve(here, '../../src/scene')

export function fastHqSource(code = readFileSync(join(scene, 'hqCity.js'), 'utf8'), url = p => pathToFileURL(p).href) {
  const geom = "from './geom2d.js'", tower = "from './hqTower.js'"
  if (code.split(geom).length !== 2 || code.split(tower).length !== 2) throw Error('Review hqCity.js imports')
  return code.replace(geom, `from '${url(join(here, 'geomFast.mjs'))}'`).replace(tower, `from '${url(join(scene, 'hqTower.js'))}'`)
}

// Node only: write the variant to a temporary file and import it.
export async function loadHqFast() {
  const file = join(mkdtempSync(join(tmpdir(), 'hq-fast-')), 'hqCityFast.mjs')
  writeFileSync(file, fastHqSource())
  return import(pathToFileURL(file).href)
}
