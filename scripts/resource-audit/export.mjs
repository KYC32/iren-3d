// Aggregate the saved single-document PART 02 cycles. Never resume a partial run.
import { readFileSync, writeFileSync } from 'node:fs'
import { deepStrictEqual, equal, ok } from 'node:assert/strict'

const [, , prefix, mobile, desktop] = process.argv
if (!prefix || !mobile || !desktop) throw Error('Pass an unused CSV prefix and the m4 and desktop JSONL paths')
const samples = [[
  'profile', 'cycle', 'route', 'settled', 't_ms', 'hash_to_detail_ms', 'wait_after_detail_ms',
  'geometry', 'texture', 'programs', 'material', 'wrapper', 'instance', 'renderer_dpr', 'heap_B',
  'visible_geometry', 'hidden_only_geometry', 'registered_tree_geometry', 'hidden_roots',
  'geometry_open', 'geometry_close', 'texture_open', 'texture_close', 'ao_texture', 'label_texture',
  'x', 'y', 'z', 'qx', 'qy', 'qz', 'qw', 'fov', 'zoom',
]]
const ranges = [['initial', -1, 0], ['first', 0, 4], ['second', 4, 8], ['third_to_tenth', 8, 40], ['settle', 40, 41]]
const owners = [['profile', 'kind', 'first_registration',
  ...ranges.flatMap(([phase]) => [phase + '_open', phase + '_close']), 'balance']]
const sequence = ['childress', 'sweetwater-1', 'prince-george', 'hq']
const ms = n => n.toFixed(1)

function summarize(path, profile, viewport) {
  const rows = readFileSync(path, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line))
  equal(rows.length, 42, 'Partial or concatenated run')
  const counters = i => rows[i]?.memory.audit.byOwner ?? {}
  for (const [i, row] of rows.entries()) {
    const { memory: m } = row
    const settled = i === 41
    const route = sequence[Math.min(i, 40) % 4]
    equal(row.profile, profile)
    equal(row.task, 'cycles')
    equal(row.cycle, Math.ceil(Math.min(i, 40) / 4))
    equal(row.key, route)
    equal(row.settled ?? false, settled)
    equal(m.name, route === 'hq' ? route : 'site-' + route)
    deepStrictEqual(m.viewport, viewport)
    equal(m.summary, 1)
    equal(m.pose.length, 9)
    ok(m.pose.every(Number.isFinite))
    const previous = rows[i - 1]?.memory.t ?? 0
    ok(m.t > previous && m.detail >= m.main && m.main > 0)
    if (settled) ok(m.t - previous >= 15000)
    else ok(m.t - m.detail >= (route === 'childress' ? 1500 : 450))
    equal(m.hashTimes.length, i && !settled ? 1 : 0)
    const { totals, errors } = m.audit
    deepStrictEqual(errors, { duplicate: 0, missing: 0 })
    equal(totals.geometry, m.geometries)
    equal(totals.texture, m.textures)
    const changes = []
    for (const kind of ['geometry', 'texture']) {
      const keys = Object.keys(counters(i)).filter(key => key.startsWith(kind + '/'))
      for (const field of ['opened', 'closed']) {
        changes.push(keys.reduce((sum, key) =>
          sum + counters(i)[key][field] - (counters(i - 1)[key]?.[field] ?? 0), 0))
      }
    }
    const balance = prefix => Object.entries(counters(i)).reduce((sum, [name, c]) =>
      sum + (name.startsWith(prefix) ? c.balance : 0), 0)
    const geom = m.tree.geometry
    samples.push([profile, row.cycle, route, settled, ms(m.t),
      m.hashTimes.length ? ms(m.detail - m.hashTimes[0]) : '', ms(m.t - m.detail),
      m.geometries, m.textures, m.programs, totals.material, totals.wrapper, totals.instance, m.dpr, m.heap.usedSize,
      geom.visible, geom.hiddenOnly, geom.onTree, m.changes.filter(c => c.roots.includes(':hidden')).length,
      ...changes, balance('texture/ao.'), balance('texture/hq.label'), ...m.pose.map(n => n.toFixed(6))])
  }

  for (const key of Object.keys(counters(41)).sort()) {
    ok(/^[\w.-]+\/[\w.-]+$/.test(key))
    const fields = ranges.flatMap(([, from, to]) => ['opened', 'closed'].map(field =>
      (counters(to)[key]?.[field] ?? 0) - (counters(from)[key]?.[field] ?? 0)))
    owners.push([profile, ...key.split('/'), ...fields, counters(41)[key].balance])
  }
}

summarize(mobile, 'm4', [390, 844, 3, true])
summarize(desktop, 'desktop', [1440, 900, 1, false])
for (const [name, rows] of Object.entries({ cycles: samples, owners })) {
  writeFileSync(prefix + '-' + name + '.csv', rows.map(row => row.join(',') + '\n').join(''), { flag: 'wx' })
}
