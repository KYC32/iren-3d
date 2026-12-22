// PART 12 (b) optimized JS for the HQ layout. Same results as src/scene/geom2d.js:
// - centroid() is cached per ring array (rings from hq-city.json do not change);
// - pointInRing() first rejects points whose ray cannot cross any edge.
//   A crossing needs zi > z for one end and not the other, so z must lie in [minZ, maxZ),
//   and the crossing x is at most maxX, so x >= maxX never counts. Other points take the full test.
import { centroid as baseCentroid, pointInRing as basePointInRing } from '../../src/scene/geom2d.js'
export * from '../../src/scene/geom2d.js'

const centroids = new WeakMap()
export function centroid(ring) {
  let c = centroids.get(ring)
  if (!c) { c = baseCentroid(ring); centroids.set(ring, c) }
  return c
}

const boxes = new WeakMap()
function box(ring) {
  let b = boxes.get(ring)
  if (!b) {
    b = { maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }
    for (const [x, z] of ring) { if (x > b.maxX) b.maxX = x; if (z < b.minZ) b.minZ = z; if (z > b.maxZ) b.maxZ = z }
    boxes.set(ring, b)
  }
  return b
}
export function pointInRing(p, ring) {
  const b = box(ring)
  if (p[0] >= b.maxX || p[1] < b.minZ || p[1] >= b.maxZ) return false
  return basePointInRing(p, ring)
}
