import { expect, it } from 'vitest'
import { ledger, treeCounts } from './ledger.mjs'

it('counts texture registrations separately from the common WebGL allocation', () => {
  const book = ledger()
  const day = {}, night = {}, handle = {}
  book.add('wrapper', day, 'facade')
  book.add('wrapper', night, 'facade')
  book.add('texture', handle, 'facade')
  const first = book.snapshot()
  book.remove('wrapper', day)
  expect(book.snapshot().totals).toEqual({ texture: 1, wrapper: 1 })
  expect(first.totals).toEqual({ texture: 1, wrapper: 2 })
  book.remove('wrapper', night)
  book.remove('texture', handle)
  expect(book.snapshot().totals).toEqual({ texture: 0, wrapper: 0 })
})

it('keeps the first registration owner, detects unmatched events and allows re-registration', () => {
  const book = ledger()
  const item = {}
  book.add('geometry', item, 'city')
  book.add('geometry', item, 'other')
  book.remove('geometry', item)
  book.remove('geometry', item)
  book.add('geometry', item, 'site')
  expect(book.snapshot()).toEqual({
    totals: { geometry: 1 }, errors: { duplicate: 1, missing: 1 },
    byOwner: {
      'geometry/city': { opened: 1, closed: 1, balance: 0 },
      'geometry/site': { opened: 1, closed: 0, balance: 1 },
    },
  })
})

it('separates a hidden subtree from a shared primitive and off-tree registrations', () => {
  const book = ledger()
  const shared = {}, hidden = {}, detached = {}
  const texture = { isTexture: true }
  const mat = { map: texture, bumpMap: texture }
  const mesh = geometry => ({ visible: true, geometry, material: [mat, mat], children: [] })
  for (const item of [shared, hidden, detached]) book.add('geometry', item, 'model')
  book.add('wrapper', texture, 'ground')
  const scene = { visible: true, children: [
    mesh(shared), { visible: false, children: [mesh(shared), mesh(hidden)] },
  ] }
  const counts = treeCounts(scene, book)
  expect(counts.geometry).toEqual({ visible: 1, hiddenOnly: 1, shared: 1, onTree: 2 })
  expect(counts.texture).toEqual({ visible: 1, hiddenOnly: 0, shared: 1, onTree: 1 })
  expect(counts.material.onTree).toBe(0)
  expect(book.snapshot().totals.geometry - counts.geometry.onTree).toBe(1)
})
