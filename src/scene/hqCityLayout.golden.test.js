// PART 12-06a: the HQ layout uses cached centroids and a box rejection before the ray test.
// The layout must stay exactly the same as with the plain centroid() / pointInRing().
import { describe, expect, it } from 'vitest'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { hqCityLayout } from './hqCity.js'
import { cachedCentroid, centroid, pointInRing, pointInRingFast } from './geom2d.js'

const here = dirname(fileURLToPath(import.meta.url))
const file = () => JSON.parse(readFileSync(resolve(here, '../../public/data/hq-city.json'), 'utf8'))

// hqCity.js with the fast helpers swapped back to the plain ones (the layout before 12-06a).
async function referenceLayout() {
  let code = readFileSync(join(here, 'hqCity.js'), 'utf8')
  const swaps = [
    ['centroid, cachedCentroid, pointInRingFast,', 'centroid, pointInRing,'],
    ["from './geom2d.js'", `from '${pathToFileURL(join(here, 'geom2d.js')).href}'`],
    ["from './hqTower.js'", `from '${pathToFileURL(join(here, 'hqTower.js')).href}'`],
  ]
  for (const [a, b] of swaps) {
    expect(code.split(a).length, a).toBe(2)
    code = code.replace(a, b)
  }
  code = code.replaceAll('cachedCentroid(', 'centroid(').replaceAll('pointInRingFast(', 'pointInRing(')
  const path = join(mkdtempSync(join(tmpdir(), 'hq-ref-')), 'hqCityReference.mjs')
  writeFileSync(path, code)
  return (await import(pathToFileURL(path).href)).hqCityLayout
}

describe('HQ layout with fast ring tests', () => {
  it('matches the plain-helper layout on the real HQ data', async () => {
    const reference = await referenceLayout()
    const ours = hqCityLayout(file()), theirs = reference(file())
    expect(ours.buildings.length).toBeGreaterThan(0)
    expect(isDeepStrictEqual(ours, theirs)).toBe(true)
  })

  it('pointInRingFast answers like pointInRing, also on vertices and edges', () => {
    const rings = [
      [[0, 0], [4, 0], [4, 4], [0, 4]],
      [[0, 0], [6, 0], [6, 2], [2, 2], [2, 6], [0, 6]],
      [[1, 1], [5, 2], [3, 5], [4, 3]],
      [[0, 0], [3, 0], [3, 0], [3, 3], [0, 3]],
    ]
    for (const ring of rings) for (let x = -1; x <= 7; x += 0.5) for (let z = -1; z <= 7; z += 0.5) {
      expect(pointInRingFast([x, z], ring), `${x},${z}`).toBe(pointInRing([x, z], ring))
    }
  })

  it('cachedCentroid gives the plain centroid and reuses it for the same ring', () => {
    const ring = [[0, 0], [4, 0], [4, 2], [0, 2]]
    expect(cachedCentroid(ring)).toEqual(centroid(ring))
    expect(cachedCentroid(ring)).toBe(cachedCentroid(ring))
  })
})
