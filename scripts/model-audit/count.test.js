import { expect, it } from 'vitest'
import { addDraw, timers } from './count.mjs'

it('assigns submitted instance triangles once and keeps shadow and unknown draws separate', () => {
  const frame = { main: {}, shadow: {} }
  const parent = { name: 'audit-hall', parent: { name: 'audit-block' } }
  const mesh = { parent, count: 20 }
  addDraw(frame, 'main', mesh, 1, 240)
  addDraw(frame, 'main', mesh, 0, 0)
  addDraw(frame, 'shadow', mesh, 1, 240)
  addDraw(frame, 'shadow', {}, 2, 12)
  expect(frame).toEqual({
    main: { horizon: { calls: 1, triangles: 240 } },
    shadow: { horizon: { calls: 1, triangles: 240 }, other: { calls: 2, triangles: 12 } },
  })
})

it('separates nested assembly, merge and geometry costs including failed calls', () => {
  let t = 0
  const { time, rows } = timers(() => t)
  time('group', () => {
    t += 3
    time('merge', () => time('shape', () => { t += 7 }))
    t += 2
  })
  expect(() => time('merge', () => { t += 4; throw Error('stop') })).toThrow('stop')
  expect(rows.group).toEqual({ calls: 1, self: 5, total: 12 })
  expect(rows.merge).toEqual({ calls: 2, self: 4, total: 11 })
  expect(Object.values(rows).reduce((n, row) => n + row.self, 0)).toBe(t)
})
