// PART 12 bench page. Runs each candidate in each available mode inside one page and checks every
// result against the current JS (a). No network output; the runner reads window.bench results.
import { quarterEstimate, schedule } from '../../../src/data/revenue.js'
import { viewInfra } from '../../../src/data/view.js'
import { hqCityLayout } from '../../../src/scene/hqCity.js'
import { hqCityLayout as hqFast } from 'virtual:hq-fast'
import { mergeParts } from '../../../src/scene/mergeStatic.js'
import { assemble, mergeKernel, mergePartsFast, packGroups } from '../mergeFast.mjs'
import { hallPartsFromGlb } from '../hall.mjs'
import { mergeView, revenueInput, same } from '../golden.mjs'

const now = () => performance.now()
const json = (url) => fetch(url).then(r => r.json())
async function gunzip(url) {
  const r = await fetch(url)
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

let worker, seq = 0
const pending = new Map()
function call(kind, payload, transfer = []) {
  const id = ++seq
  return new Promise(resolve => { pending.set(id, resolve); worker.postMessage({ id, kind, payload }, transfer) })
}
function startWorker() {
  return new Promise(resolve => {
    worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: { id, result } }) => { if (id === 0) resolve(); else { pending.get(id)(result); pending.delete(id) } }
  })
}
const disposeAll = (items) => { for (const m of items) { m.geometry.dispose(); if (m.ownMaterial) m.material.dispose() } }

async function prepareInputs() {
  const raw = await json('/data/infra.json'), hq = await json('/data/hq-city.json')
  const hall = await hallPartsFromGlb(await gunzip('/models/horizon-hall.glb.gz'))
  const last = 2028 * 12
  const data = viewInfra(raw, last)
  const rows = data.sites.flatMap(site => schedule(data, site))
  const picked = rows.map(r => ({ ...revenueInput(r), key: r.key }))
  const quarters = Array.from({ length: 20 }, (_, i) => 2025 * 12 + i * 3)
  return { raw, hq, hall, rows, picked, quarters, month: 2026 * 12 + 6 }
}

// Each mode returns the result in the shape the golden check compares.
function modes(x) {
  const hallAll = () => [...x.hall.always, ...x.hall.closed, ...x.hall.open]
  const r4View = (items) => { const v = mergeView(items); disposeAll(items); return v }
  return {
    r1: {
      a: async () => x.quarters.map(q => quarterEstimate(x.rows, q)),
      c: async () => call('r1', { rows: x.picked, quarters: x.quarters }),
    },
    r2: {
      a: async () => viewInfra(x.raw, x.month),
      c: async () => call('r2', { month: x.month }),
    },
    r3: {
      a: async () => hqCityLayout(x.hq),
      b: async () => hqFast(x.hq),
      c: async () => call('r3', {}),
    },
    r4: {
      a: async () => r4View(mergeParts(hallAll())),
      b: async () => r4View(mergePartsFast(hallAll())),
      c: async () => {
        const groups = packGroups(hallAll())
        const inputs = groups.map(g => g.input)
        const transfer = inputs.flatMap(i => i.parts.flatMap(p => Object.values(p).filter(ArrayBuffer.isView).map(a => a.buffer)))
        const outs = await call('r4', inputs, transfer)
        return r4View(groups.map((g, i) => assemble(g, outs[i])))
      },
    },
  }
}

window.bench = {
  async run({ rounds = 12, candidates = ['r1', 'r2', 'r3', 'r4'] } = {}) {
    const t0 = now()
    const x = await prepareInputs()
    const prepareMs = now() - t0
    let t = now()
    await startWorker()
    const workerStartMs = now() - t
    t = now()
    await call('init', { raw: x.raw, hq: x.hq })
    const workerInitMs = now() - t
    const all = modes(x)
    const ref = {}, samples = {}, mismatches = []
    for (const c of candidates) ref[c] = null
    for (let round = 0; round < rounds; round++) {
      for (const c of candidates) {
        const names = Object.keys(all[c])
        const order = names.map((_, i) => names[(i + round) % names.length])
        for (const m of order) {
          const s = now()
          const result = await all[c][m]()
          const ms = now() - s
          ;((samples[c] ??= {})[m] ??= []).push(ms)
          if (m === 'a' && ref[c] == null) ref[c] = result
          const diff = ref[c] == null ? null : same(ref[c], result)
          if (diff && mismatches.length < 20) mismatches.push({ c, m, round, diff })
        }
      }
    }
    return { prepareMs, workerStartMs, workerInitMs, samples, mismatches, rounds }
  },
}
